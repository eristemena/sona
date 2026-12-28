import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

/** One part of the speech. Two words can be in one part, and one word in two. */
export interface TtsSpokenEvent {
  text: string;
  startMs: number;
  endMs: number;
  isPunctuation: boolean;
}

/** One try of a text. The voice is a little different each time. */
export interface TtsTry {
  /** A WAV file, so it can be measured. */
  audioData: Uint8Array;
  events: TtsSpokenEvent[];
}

export interface TakeTriesOptions {
  /** More than one try only as long as there were fewer requests than this in the last minute. */
  below: number;
  /** All tries or nothing: `now` throws when there is no room, `wait` waits for it. */
  all?: 'now' | 'wait';
}

export interface TtsProviderAdapter {
  id: string;
  /** How many tries of a text there should be, to choose from. */
  tries: number;
  /** The names under which a clip is saved: chosen from all tries, or from fewer. */
  voicesAt(speed: SpeechSpeed): { best: string; fewer: string };
  /** The name of the clip that the version before made for this text. It is still good to play. */
  olderVoiceAt(text: string, speed: SpeechSpeed): string;
  /** An even older name, only for a text with English: a Korean voice reads it. Null for the others. */
  worseVoiceAt(text: string, speed: SpeechSpeed): string | null;
  isConfigured(): boolean;
  /** Takes places for the tries of one text, and gives their number. */
  takeTries(options: TakeTriesOptions): Promise<number>;
  /** With `waitForAll`, it also waits for a try that is much later than the first one. */
  synthesize(text: string, speed: SpeechSpeed, tries: number, waitForAll?: boolean): Promise<TtsTry[]>;
  /** Asks whether the key works. Makes no audio. Throws the reason when it does not. */
  checkKey(): Promise<void>;
}
