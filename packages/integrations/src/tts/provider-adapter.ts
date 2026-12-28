import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

/** One part of the speech. Two words can be in one part, and one word in two. */
export interface TtsSpokenEvent {
  text: string;
  startMs: number;
  endMs: number;
  isPunctuation: boolean;
}

export interface TtsProviderResponse {
  audioData: Uint8Array;
  durationMs: number;
  events: TtsSpokenEvent[];
}

export interface TtsProviderAdapter {
  id: string;
  /**
   * The names under which a clip of this text is saved: the voices together with their speed. The best one comes
   * first. Another one is only for when the best one does not work.
   */
  voicesAt(text: string, speed: SpeechSpeed): string[];
  isConfigured(): boolean;
  /** `voice` is one of `voicesAt`. Without it: the best one. */
  synthesize(text: string, speed: SpeechSpeed, voice?: string): Promise<TtsProviderResponse>;
  /** How many clips of one word there should be, to choose from. */
  wordTries: number;
  /** The names under which the clip of one word is saved: chosen from all its tries, or from fewer. */
  wordVoices: { best: string; fewer: string };
  /**
   * Takes places for the tries of one word, and gives their number. The lines of a lesson come first, so there can be
   * fewer. With `all`, it takes all places or throws.
   */
  takeWordTries(all: boolean): Promise<number>;
  /** The same word some times, as WAV files. The voice is a little different each time. */
  synthesizeWord(text: string, tries: number): Promise<Uint8Array[]>;
  /** Asks whether the key works. Makes no audio. Throws the reason when it does not. */
  checkKey(): Promise<void>;
}
