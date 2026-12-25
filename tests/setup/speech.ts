import type { AzureSpeechOptions, SpeechAnswer } from "../../packages/services/src/providers/azure-speech.js";

type Speak = NonNullable<AzureSpeechOptions["speak"]>;

/** Pretends to be the voice service: half a second for each word. No test calls the real one. */
export const pretendSpeak: Speak = async (text): Promise<SpeechAnswer> => {
  const words = text.split(" ");
  return {
    clip: {
      audioData: new TextEncoder().encode(`sound of ${text}`),
      durationMs: words.length * 500,
      events: words.map((word, index) => ({
        text: word,
        startMs: index * 500,
        endMs: (index + 1) * 500,
        isPunctuation: false,
      })),
    },
  };
};
