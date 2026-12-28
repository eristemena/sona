import type { AzureSpeechOptions, SpeechAnswer } from "../../packages/services/src/providers/azure-speech.js";
import { pretendWav } from "./word-sound.js";

type Speak = NonNullable<AzureSpeechOptions["speak"]>;

/** Pretends to be the voice service: half a second for each word, and longer when slow. No test calls the real one. */
export const pretendSpeak: Speak = async (text, speed, _key, _region, _limitMs, hasEnglishVoice, isOneWord): Promise<SpeechAnswer> => {
  if (isOneWord) {
    return { clip: { audioData: pretendWav({ ms: 100 * text.length }), durationMs: 100 * text.length, events: [] } };
  }
  const words = text.split(" ");
  const wordMs = speed === "slow" ? 700 : 500;
  return {
    clip: {
      audioData: new TextEncoder().encode(`${speed === "slow" ? "slow " : ""}sound of ${text}${hasEnglishVoice ? " in two voices" : ""}`),
      durationMs: words.length * wordMs,
      events: words.map((word, index) => ({
        text: word,
        startMs: index * wordMs,
        endMs: (index + 1) * wordMs,
        isPunctuation: false,
      })),
    },
  };
};
