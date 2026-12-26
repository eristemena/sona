import type {
  TtsProviderAdapter,
  TtsProviderResponse,
  TtsSpokenEvent,
} from "@sona/integrations/tts/provider-adapter";

import { SLOW_RATE, type SpeechSpeed } from "@sona/domain/settings/study-preferences";

import type { SpeechPace } from "../limits/speech-pace.js";
import { SpeechError } from "./speech-error.js";

export const SPEECH_VOICE = "ko-KR-HyunsuNeural";
/** The voice from before. It has one speed, and its clips play until there are new ones. */
export const HD_VOICE = "ko-KR-Hyunsu:DragonHDLatestNeural";
export const SPEECH_VOICE_NAME = "Hyunsu";
export const DEFAULT_SPEECH_REGION = "southeastasia";

const SPEECH_LIMIT_MS = 10_000;
const REASON_LIMIT_MS = 4_000;
/** The service counts in parts of 100 nanoseconds. */
const TICKS_PER_MS = 10_000;
/** 96 kbit a second. The length that the SDK gives is up to a second too short. */
const BYTES_PER_MS = 12;

const SLOW = `${Math.round((SLOW_RATE - 1) * 100)}%`;

/** What one try gave: a clip, or the little that the package says about a failure. */
export type SpeechAnswer =
  | { clip: TtsProviderResponse }
  | { failure: "too-many" | "refused" | "used-up" | "unreachable" | "unknown" };

export interface AzureSpeechOptions {
  getKey: () => string | null;
  region?: string | undefined;
  pace: Pick<SpeechPace, "take" | "tryTake">;
  /** Only for tests. */
  fetch?: typeof fetch;
  speak?: (text: string, speed: SpeechSpeed, key: string, region: string, limitMs: number) => Promise<SpeechAnswer>;
}

export class AzureSpeechProvider implements TtsProviderAdapter {
  readonly id = "azure";
  private readonly region: string;

  constructor(private readonly options: AzureSpeechOptions) {
    this.region = options.region ?? DEFAULT_SPEECH_REGION;
  }

  voiceAt(speed: SpeechSpeed): string {
    return speed === "slow" ? `${SPEECH_VOICE} rate${SLOW}` : SPEECH_VOICE;
  }

  isConfigured(): boolean {
    return Boolean(this.options.getKey()?.trim());
  }

  /** One request. Ends in at most 19 seconds: 5 for a free place, 10 for the clip, 4 for the reason. */
  async synthesize(text: string, speed: SpeechSpeed): Promise<TtsProviderResponse> {
    const key = this.key();
    await this.options.pace.take();
    const answer = await (this.options.speak ?? speakWithAzure)(
      text,
      speed,
      key,
      this.region,
      SPEECH_LIMIT_MS,
    );

    if ("clip" in answer) {
      return answer.clip;
    }
    if (answer.failure !== "unknown" && answer.failure !== "unreachable") {
      throw new SpeechError(answer.failure);
    }
    // A wrong key and no connection look the same up to here.
    if (this.options.pace.tryTake()) {
      await this.askReason(key);
    }
    throw new SpeechError(answer.failure === "unreachable" ? "unreachable" : "failed");
  }

  async checkKey(): Promise<void> {
    const key = this.key();
    await this.options.pace.take();
    await this.askReason(key);
  }

  private key(): string {
    const key = this.options.getKey()?.trim();
    if (!key) {
      throw new SpeechError("no-key");
    }
    return key;
  }

  /**
   * Sends a request without a text. It makes no audio and uses nothing of the free amount.
   * A good key gets 400, because there is no text.
   */
  private async askReason(key: string): Promise<void> {
    let status: number;
    try {
      const response = await (this.options.fetch ?? fetch)(
        `https://${this.region}.tts.speech.microsoft.com/cognitiveservices/v1`,
        {
          method: "POST",
          headers: {
            "Ocp-Apim-Subscription-Key": key,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
          },
          signal: AbortSignal.timeout(REASON_LIMIT_MS),
        },
      );
      status = response.status;
      await response.body?.cancel();
    } catch {
      throw new SpeechError("unreachable");
    }

    if (status === 401) throw new SpeechError("refused");
    if (status === 403) throw new SpeechError("used-up");
    if (status === 429) throw new SpeechError("too-many");
    if (status >= 500) throw new SpeechError("unreachable");
    if (status !== 400 && status >= 300) throw new SpeechError("failed");
  }
}

/** The request for one clip. The service speaks slowly itself: a slowed clip sounds fuzzy. */
export function toSsml(text: string, speed: SpeechSpeed): string {
  const characters: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
  const safe = text
    // XML knows no signs like these, also not as a code.
    .replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, " ")
    .replace(/[&<>"']/g, (character) => characters[character]!);
  const spoken = speed === "slow" ? `<prosody rate="${SLOW}">${safe}</prosody>` : safe;
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ko-KR"><voice name="${SPEECH_VOICE}">${spoken}</voice></speak>`;
}

/** Never throws, and never gives a text of the service back: it could have a part of the key in it. */
async function speakWithAzure(
  text: string,
  speed: SpeechSpeed,
  key: string,
  region: string,
  limitMs: number,
): Promise<SpeechAnswer> {
  // Loaded at the first new clip, so Sona starts fast and small.
  const sdk = await import("microsoft-cognitiveservices-speech-sdk");
  const config = sdk.SpeechConfig.fromSubscription(key, region);
  config.speechSynthesisOutputFormat =
    sdk.SpeechSynthesisOutputFormat.Audio24Khz96KBitRateMonoMp3;
  config.setProperty(sdk.PropertyId.SpeechServiceResponse_RequestWordBoundary, "true");

  const synthesizer = new sdk.SpeechSynthesizer(config, null);
  const events: TtsSpokenEvent[] = [];
  let limit: NodeJS.Timeout | undefined;

  try {
    return await new Promise<SpeechAnswer>((resolve) => {
      limit = setTimeout(() => resolve({ failure: "unreachable" }), limitMs);

      const explain = (code: number, details: string): SpeechAnswer => {
        const { CancellationErrorCode: codes } = sdk;
        if (/quota/i.test(details) || code === codes.Forbidden) return { failure: "used-up" };
        if (code === codes.TooManyRequests || /\b429\b/.test(details)) return { failure: "too-many" };
        if (code === codes.AuthenticationFailure) return { failure: "refused" };
        return { failure: "unknown" };
      };

      synthesizer.wordBoundary = (_, event) => {
        events.push({
          text: event.text,
          startMs: Math.round(event.audioOffset / TICKS_PER_MS),
          endMs: Math.round((event.audioOffset + event.duration) / TICKS_PER_MS),
          isPunctuation: event.boundaryType === sdk.SpeechSynthesisBoundaryType.Punctuation,
        });
      };
      synthesizer.SynthesisCanceled = (_, event) => {
        const details = sdk.CancellationDetails.fromResult(event.result);
        resolve(explain(details.ErrorCode, String(details.errorDetails)));
      };
      synthesizer.speakSsmlAsync(
        toSsml(text, speed),
        (result) => {
          const done = result.reason === sdk.ResultReason.SynthesizingAudioCompleted;
          if (done && result.audioData.byteLength > 0) {
            resolve({
              clip: {
                audioData: new Uint8Array(result.audioData),
                durationMs: Math.round(result.audioData.byteLength / BYTES_PER_MS),
                events,
              },
            });
          } else {
            resolve(explain(0, String(result.errorDetails)));
          }
        },
        (error) => resolve(explain(0, String(error))),
      );
    });
  } finally {
    clearTimeout(limit);
    // Nobody waits for this. The connection may be broken already.
    try {
      synthesizer.close(undefined, () => undefined);
    } catch {
      // It was closed already.
    }
  }
}
