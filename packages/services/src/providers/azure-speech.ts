import type {
  TtsProviderAdapter,
  TtsProviderResponse,
  TtsSpokenEvent,
} from "@sona/integrations/tts/provider-adapter";

import { hasEnglish, splitLanguages } from "@sona/domain/content/english-parts";
import { SLOW_RATE, type SpeechSpeed } from "@sona/domain/settings/study-preferences";

import type { SpeechPace } from "../limits/speech-pace.js";
import { SpeechError } from "./speech-error.js";

export const SPEECH_VOICE = "ko-KR-HyunsuNeural";
/** For the English in a line. The Korean voice reads it with Korean sounds. */
const ENGLISH_VOICE = "ko-KR-HyunsuMultilingualNeural";
/** For one word. For sentences it is the voice from before: those clips have one speed, and play until there are new ones. */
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

/** The HD voice speaks one word best, but some of its clips are rough. So a word is made more than once. */
const WORD_TRIES = 3;
/** Of the 20 in a minute. The others are for the lines of a lesson. */
const REQUESTS_FOR_WORDS = 14;
/** After the first clip, the others are here in less than a second. */
const OTHER_TRIES_LIMIT_MS = 3_000;

/** What one try gave: a clip, or the little that the package says about a failure. */
export type SpeechAnswer =
  | { clip: TtsProviderResponse }
  | { failure: "too-many" | "refused" | "used-up" | "unreachable" | "unknown" };

type SpeechFailureOfAnswer = Extract<SpeechAnswer, { failure: unknown }>["failure"];

export interface AzureSpeechOptions {
  getKey: () => string | null;
  region?: string | undefined;
  pace: Pick<SpeechPace, "take" | "tryTake">;
  /** Only for tests. */
  fetch?: typeof fetch;
  speak?: (
    text: string,
    speed: SpeechSpeed,
    key: string,
    region: string,
    limitMs: number,
    hasEnglishVoice: boolean,
    /** Then the clip is a WAV file. */
    isOneWord?: boolean,
  ) => Promise<SpeechAnswer>;
}

export class AzureSpeechProvider implements TtsProviderAdapter {
  readonly id = "azure";
  readonly wordTries = WORD_TRIES;
  readonly wordVoices = {
    best: `${HD_VOICE} rate${SLOW} best of ${WORD_TRIES}`,
    fewer: `${HD_VOICE} rate${SLOW} best of fewer`,
  };
  private readonly region: string;

  constructor(private readonly options: AzureSpeechOptions) {
    this.region = options.region ?? DEFAULT_SPEECH_REGION;
  }

  voicesAt(text: string, speed: SpeechSpeed): string[] {
    const voices = hasEnglish(text) ? [`${SPEECH_VOICE}+${ENGLISH_VOICE}`, SPEECH_VOICE] : [SPEECH_VOICE];
    return speed === "slow" ? voices.map((voice) => `${voice} rate${SLOW}`) : voices;
  }

  isConfigured(): boolean {
    return Boolean(this.options.getKey()?.trim());
  }

  /** One request. Ends in at most 19 seconds: 5 for a free place, 10 for the clip, 4 for the reason. */
  async synthesize(text: string, speed: SpeechSpeed, voice?: string): Promise<TtsProviderResponse> {
    const [best] = this.voicesAt(text, speed);
    const key = this.key();
    await this.options.pace.take();
    const answer = await (this.options.speak ?? speakWithAzure)(
      text,
      speed,
      key,
      this.region,
      SPEECH_LIMIT_MS,
      hasEnglish(text) && (voice ?? best) === best,
    );

    return "clip" in answer ? answer.clip : this.explain(key, answer.failure);
  }

  async takeWordTries(all: boolean): Promise<number> {
    this.key();
    const { pace } = this.options;
    const firstMax = REQUESTS_FOR_WORDS - WORD_TRIES + 1;
    if (!all) {
      await pace.take();
    } else if (!pace.tryTake(firstMax)) {
      throw new SpeechError("too-many");
    }

    let tries = 1;
    while (tries < WORD_TRIES && pace.tryTake(all ? firstMax + tries : REQUESTS_FOR_WORDS)) {
      tries += 1;
    }
    return tries;
  }

  /** All requests go out together. Throws the reason only when none of them gives a clip. */
  async synthesizeWord(text: string, tries: number): Promise<Uint8Array[]> {
    const key = this.key();
    const speak = this.options.speak ?? speakWithAzure;
    const answers = await waitForMost(
      Array.from({ length: tries }, () => speak(text, "slow", key, this.region, SPEECH_LIMIT_MS, false, true)),
    );
    const sounds = answers.flatMap((answer) => ("clip" in answer ? [answer.clip.audioData] : []));
    if (sounds.length === 0) {
      const failures = answers.flatMap((answer) => ("failure" in answer ? [answer.failure] : []));
      const known = failures.find((failure) => failure !== "unknown" && failure !== "unreachable");
      return this.explain(key, known ?? failures[0] ?? "unknown");
    }
    return sounds;
  }

  private async explain(key: string, failure: SpeechFailureOfAnswer): Promise<never> {
    if (failure !== "unknown" && failure !== "unreachable") {
      throw new SpeechError(failure);
    }
    // A wrong key and no connection look the same up to here.
    if (this.options.pace.tryTake()) {
      await this.askReason(key);
    }
    throw new SpeechError(failure === "unreachable" ? "unreachable" : "failed");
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
export function toSsml(text: string, speed: SpeechSpeed, hasEnglishVoice = hasEnglish(text)): string {
  const start = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis"';
  if (!hasEnglishVoice) {
    return `${start} xml:lang="ko-KR"><voice name="${SPEECH_VOICE}">${toSpoken(text, speed)}</voice></speak>`;
  }

  const voices = splitLanguages(text).map((part, index, parts) => {
    // Without this, each change of the voice is a pause of more than half a second.
    const quiet = [index > 0 && "Leading", index < parts.length - 1 && "Tailing"]
      .map((place) => (place ? `<mstts:silence type="${place}-exact" value="0ms"/>` : ""))
      .join("");
    const spoken = toSpoken(part.text, speed);
    return part.isEnglish
      ? `<voice name="${ENGLISH_VOICE}">${quiet}<lang xml:lang="en-US">${spoken}</lang></voice>`
      : `<voice name="${SPEECH_VOICE}">${quiet}${spoken}</voice>`;
  });
  return `${start} xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="ko-KR">${voices.join("")}</speak>`;
}

/** The request for one word alone. */
export function toWordSsml(text: string): string {
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ko-KR"><voice name="${HD_VOICE}">${toSpoken(text, "slow")}</voice></speak>`;
}

/** The answers of all requests, or those that came a short time after the first clip. */
function waitForMost(requests: Array<Promise<SpeechAnswer>>): Promise<SpeechAnswer[]> {
  return new Promise((resolve, reject) => {
    const answers: SpeechAnswer[] = [];
    let limit: NodeJS.Timeout | undefined;
    const finish = () => {
      clearTimeout(limit);
      resolve([...answers]);
    };
    for (const request of requests) {
      request.then((answer) => {
        answers.push(answer);
        if (answers.length === requests.length) {
          finish();
        } else if ("clip" in answer) {
          limit ??= setTimeout(finish, OTHER_TRIES_LIMIT_MS);
        }
      }, reject);
    }
  });
}

function toSpoken(text: string, speed: SpeechSpeed): string {
  const characters: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
  const safe = text
    // XML knows no signs like these, also not as a code.
    .replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, " ")
    .replace(/[&<>"']/g, (character) => characters[character]!);
  return speed === "slow" ? `<prosody rate="${SLOW}">${safe}</prosody>` : safe;
}

/** Never throws, and never gives a text of the service back: it could have a part of the key in it. */
async function speakWithAzure(
  text: string,
  speed: SpeechSpeed,
  key: string,
  region: string,
  limitMs: number,
  hasEnglishVoice: boolean,
  isOneWord = false,
): Promise<SpeechAnswer> {
  // Loaded at the first new clip, so Sona starts fast and small.
  const sdk = await import("microsoft-cognitiveservices-speech-sdk");
  const config = sdk.SpeechConfig.fromSubscription(key, region);
  config.speechSynthesisOutputFormat = isOneWord
    ? sdk.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm
    : sdk.SpeechSynthesisOutputFormat.Audio24Khz96KBitRateMonoMp3;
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
        isOneWord ? toWordSsml(text) : toSsml(text, speed, hasEnglishVoice),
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
