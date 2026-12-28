import type { AzureSpeechOptions, SpeechAnswer } from "../../packages/services/src/providers/azure-speech.js";
import { pretendWav } from "./speech-sound.js";

type Speak = NonNullable<AzureSpeechOptions["speak"]>;

const WORD_MS = { slow: 700, normal: 500 };
/** The silence at the start of a pretend clip. */
const LEAD_MS = 50;

/** Pretends to be the voice service: half a second for each word, and longer when slow. No test calls the real one. */
export const pretendSpeak: Speak = async (text, speed): Promise<SpeechAnswer> => {
  const words = text.split(" ");
  const wordMs = WORD_MS[speed];
  return {
    clip: {
      // Each text has its own pitch, so two texts never have the same file.
      audioData: pretendWav({ ms: words.length * wordMs, leadMs: LEAD_MS, pitch: 100 + ([...text].reduce((sum, sign) => (sum * 31 + sign.codePointAt(0)!) % 9_973, 0) / 100) }),
      events: words.map((word, index) => ({
        text: word,
        startMs: LEAD_MS + index * wordMs,
        endMs: LEAD_MS + (index + 1) * wordMs,
        isPunctuation: false,
      })),
    },
  };
};
