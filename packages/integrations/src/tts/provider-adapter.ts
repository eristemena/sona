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
  voice: string;
  isConfigured(): boolean;
  synthesize(text: string): Promise<TtsProviderResponse>;
  /** Asks whether the key works. Makes no audio. Throws the reason when it does not. */
  checkKey(): Promise<void>;
}
