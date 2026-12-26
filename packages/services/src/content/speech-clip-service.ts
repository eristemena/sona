import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { OldClip, SqliteSpeechClipRepository } from '@sona/data/sqlite/speech-clip-repository'
import { locateSpokenWords, normalizeSpeechText, type SpokenRange } from '@sona/domain/content/speech-words'
import { SLOW_RATE, type SpeechSpeed } from '@sona/domain/settings/study-preferences'
import type { TtsProviderAdapter } from '@sona/integrations/tts/provider-adapter'

import type { CountPaidCall } from '../limits/paid-limit.js'
import { HD_VOICE } from '../providers/azure-speech.js'
import { buildOldAudioFileName, hasCachedAudioFile, hashOldText } from './audio-file-cache.js'
import { resolveAudioFile } from './audio-file.js'

export interface SpeechClip {
  audioFile: string
  voice: string
  modelId: string
  words: SpokenRange[]
  durationMs: number
  /** Only for a clip that the player has to slow down itself. */
  playbackRate?: number
  fromCache: boolean
}

interface SpeechClipServiceOptions {
  repository: SqliteSpeechClipRepository
  audioDirectory: string
  provider: TtsProviderAdapter
  countPaidCall?: CountPaidCall | undefined
}

/** Finds or makes the clip of a text. The same text has one clip for each speed, also in review. */
export class SpeechClipService {
  readonly audioDirectory: string
  /** One request, also when two devices ask for the same clip. */
  private readonly inProgress = new Map<string, Promise<SpeechClip>>()

  constructor(private readonly options: SpeechClipServiceOptions) {
    this.audioDirectory = options.audioDirectory
    mkdirSync(this.audioDirectory, { recursive: true })
  }

  /** What can play now: the clip of this speed, or else the one of the HD voice from before. */
  findSaved(text: string, speed: SpeechSpeed): SpeechClip | null {
    const clip = this.find(text, speed)
    if (clip) {
      return clip
    }
    const hd = this.findHd(text)
    return hd && speed === 'slow' ? { ...hd, playbackRate: SLOW_RATE } : hd
  }

  find(text: string, speed: SpeechSpeed): SpeechClip | null {
    return this.findIn(text, this.options.provider.voiceAt(speed))
  }

  findHd(text: string): SpeechClip | null {
    return this.findIn(text, HD_VOICE)
  }

  private findIn(text: string, voice: string): SpeechClip | null {
    const clip = this.options.repository.find(this.keyOf(normalizeSpeechText(text), voice))
    return clip && this.hasFile(clip.audioFile)
      ? {
          audioFile: clip.audioFile,
          voice: clip.voice,
          modelId: clip.provider,
          words: clip.words,
          durationMs: clip.durationMs,
          fromCache: true,
        }
      : null
  }

  /**
   * The clip of the first voice of Sona, only when it has this same text. It plays as long as
   * there is no new clip.
   */
  findOld(text: string, blockId: string | null = null): OldClip | null {
    const { repository } = this.options
    const saved = repository
      .findOldClips(hashOldText(text), blockId)
      .find((clip) => this.hasFile(clip.audioFile))
    if (saved) {
      return saved
    }

    // A clip that was first made in review has only a file.
    for (const { modelId, voice } of repository.listOldVoices()) {
      const audioFile = buildOldAudioFileName(text, modelId, voice).find((name) => this.hasFile(name))
      if (audioFile) {
        return { audioFile, modelId, voice, durationMs: null, timings: [] }
      }
    }
    return null
  }

  /** Throws a SpeechError with the reason when there is no clip and none can be made. */
  async ensure(text: string, speed: SpeechSpeed): Promise<SpeechClip> {
    const saved = this.find(text, speed)
    if (saved) {
      return saved
    }

    const normalized = normalizeSpeechText(text)
    const voice = this.options.provider.voiceAt(speed)
    const name = `${voice} ${normalized}`
    const running = this.inProgress.get(name)
    if (running) {
      return running
    }

    const request = this.create(normalized, speed, voice).finally(() => this.inProgress.delete(name))
    this.inProgress.set(name, request)
    return request
  }

  private async create(text: string, speed: SpeechSpeed, voice: string): Promise<SpeechClip> {
    const { provider, repository, countPaidCall } = this.options
    if (provider.isConfigured()) {
      countPaidCall?.()
    }
    const { audioData, durationMs, events } = await provider.synthesize(text, speed)

    // The name comes from the sound, so a file always belongs to the word times in its row.
    const audioFile = `${createHash('sha256').update(audioData).digest('hex')}.mp3`
    const file = path.join(this.audioDirectory, audioFile)
    const unfinished = path.join(this.audioDirectory, `.${audioFile}.${process.pid}`)
    await writeFile(unfinished, audioData, { flush: true, mode: 0o600 })
    await rename(unfinished, file)

    const clip = { ...this.keyOf(text, voice), audioFile, words: locateSpokenWords(text, events), durationMs }
    repository.save({ ...clip, createdAt: Date.now() })
    return { audioFile, voice, modelId: clip.provider, words: clip.words, durationMs, fromCache: false }
  }

  private keyOf(normalized: string, voice: string) {
    return { textHash: createHash('sha256').update(normalized).digest('hex'), provider: this.options.provider.id, voice }
  }

  private hasFile(stored: string): boolean {
    return hasCachedAudioFile(resolveAudioFile(this.audioDirectory, stored))
  }
}
