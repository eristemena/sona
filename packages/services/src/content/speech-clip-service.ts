import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { OldClip, SqliteSpeechClipRepository } from '@sona/data/sqlite/speech-clip-repository'
import { hasEnglish } from '@sona/domain/content/english-parts'
import { locateSpokenWords, normalizeSpeechText, type SpokenRange } from '@sona/domain/content/speech-words'
import { SLOW_RATE, type SpeechSpeed } from '@sona/domain/settings/study-preferences'
import type { TtsProviderAdapter } from '@sona/integrations/tts/provider-adapter'

import type { CountPaidCall } from '../limits/paid-limit.js'
import { HD_VOICE } from '../providers/azure-speech.js'
import { SpeechError } from '../providers/speech-error.js'
import { buildOldAudioFileName, hasCachedAudioFile, hashOldText } from './audio-file-cache.js'
import { resolveAudioFile } from './audio-file.js'

const SPEEDS: SpeechSpeed[] = ['slow', 'normal']
const REST_MS = 10 * 60_000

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

  /** After the English voice did not work, the clips from before play until then. So a lesson does not wait at each line. */
  private restsUntil = 0

  constructor(private readonly options: SpeechClipServiceOptions) {
    this.audioDirectory = options.audioDirectory
    mkdirSync(this.audioDirectory, { recursive: true })
  }

  /** The clip of the best voice. */
  find(text: string, speed: SpeechSpeed): SpeechClip | null {
    return this.findIn(text, this.options.provider.voicesAt(text, speed)[0]!)
  }

  /** Is there a clip of a voice from before, in any speed? */
  hasOlder(text: string): boolean {
    return SPEEDS.some((speed) => this.findSecond(text, speed)) || Boolean(this.findIn(text, HD_VOICE) ?? this.findOld(text))
  }

  /** Only a text with English has a second voice: the Korean one, for when the English one does not work. */
  private findSecond(text: string, speed: SpeechSpeed): SpeechClip | null {
    const second = this.options.provider.voicesAt(text, speed)[1]
    return second ? this.findIn(text, second) : null
  }

  private findHd(text: string, speed: SpeechSpeed): SpeechClip | null {
    const hd = this.findIn(text, HD_VOICE)
    return hd && speed === 'slow' ? { ...hd, playbackRate: SLOW_RATE } : hd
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
  private findOld(text: string, blockId: string | null = null): OldClip | null {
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

  /**
   * What plays for a sentence. A Korean one plays its clip from before as long as there is no new one. One with
   * English gets a new clip at once, because the voices from before read English with Korean sounds.
   */
  async ensureSentence(text: string, speed: SpeechSpeed, blockId: string | null = null): Promise<SpeechClip | OldClip> {
    const saved = this.find(text, speed)
    if (saved) {
      return saved
    }
    const older = this.findSecond(text, speed) ?? this.findHd(text, speed) ?? this.findOld(text, blockId)
    return older && !hasEnglish(text) ? older : this.ensureOr(text, speed, older)
  }

  /** Throws a SpeechError with the reason when there is no clip and none can be made. */
  async ensure(text: string, speed: SpeechSpeed): Promise<SpeechClip> {
    return this.find(text, speed) ?? this.ensureOr(text, speed, this.findSecond(text, speed))
  }

  /** The same, but never with another voice than the best one. */
  async ensureBest(text: string, speed: SpeechSpeed): Promise<SpeechClip> {
    return this.find(text, speed) ?? this.request(text, speed, this.options.provider.voicesAt(text, speed)[0]!)
  }

  /** A text with English still plays when its voice does not work: with the older clip, or in the Korean voice. */
  private async ensureOr<Older>(text: string, speed: SpeechSpeed, older: Older | null): Promise<SpeechClip | Older> {
    const second = this.options.provider.voicesAt(text, speed)[1]
    if (older && Date.now() < this.restsUntil) {
      return older
    }

    try {
      return await this.ensureBest(text, speed)
    } catch (error) {
      const reason = error instanceof SpeechError ? error.reason : null
      if (second && reason && reason !== 'no-key') {
        this.restsUntil = Date.now() + REST_MS
      }
      if (older) {
        return older
      }
      if (second && reason === 'failed') {
        return this.request(text, speed, second)
      }
      throw error
    }
  }

  private request(text: string, speed: SpeechSpeed, voice: string): Promise<SpeechClip> {
    const normalized = normalizeSpeechText(text)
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
    const { audioData, durationMs, events } = await provider.synthesize(text, speed, voice)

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
