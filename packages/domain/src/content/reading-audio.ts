export type AudioGenerationState = 'ready' | 'pending' | 'failed' | 'unavailable'

export interface WordTiming {
  tokenIndex: number
  surface: string
  startMs: number
  endMs: number
}

export interface ReadingAudioAsset {
  blockId: string
  state: AudioGenerationState
  audioFilePath: string | null
  durationMs: number | null
  modelId: string
  voice: string
  timings: WordTiming[]
  failureMessage?: string
  fromCache: boolean
}

/** What the UI receives: an address it can play, never a path on disk. */
export type PlayableReadingAudioAsset = Omit<ReadingAudioAsset, 'audioFilePath'> & {
  audioUrl: string | null
}
