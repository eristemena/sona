import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { OldClip, SqliteSpeechClipRepository } from '@sona/data/sqlite/speech-clip-repository'
import { hasEnglish } from '@sona/domain/content/english-parts'
import { locateSpokenWords, normalizeSpeechText, type SpokenRange } from '@sona/domain/content/speech-words'
import { SLOW_RATE, type SpeechSpeed } from '@sona/domain/settings/study-preferences'
import type { TakeTriesOptions, TtsProviderAdapter } from '@sona/integrations/tts/provider-adapter'

import type { CountPaidCall } from '../limits/paid-limit.js'
import { SPEECH_VOICE } from '../providers/azure-speech.js'
import { SpeechError } from '../providers/speech-error.js'
import { buildOldAudioFileName, hasCachedAudioFile, hashOldText } from './audio-file-cache.js'
import { resolveAudioFile } from './audio-file.js'
import { chooseClip } from './speech-sound.js'

const SPEEDS: SpeechSpeed[] = ['slow', 'normal']
const REST_MS = 10 * 60_000
/**
 * Of the 20 requests in a minute, so many may be used for a second and a third try. A new lesson needs a new line every few
 * seconds, so a line takes few: then 16 new lines fit in one minute.
 */
const MORE_TRIES_BELOW = { line: 6, word: 14 }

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

  /** After a new clip of a line with English did not work, the clips from before play until then. So a lesson does not wait at each line. */
  private restsUntil = 0

  constructor(private readonly options: SpeechClipServiceOptions) {
    this.audioDirectory = options.audioDirectory
    mkdirSync(this.audioDirectory, { recursive: true })
  }

  /** The best clip that can play now. It asks nobody. */
  find(text: string, speed: SpeechSpeed): SpeechClip | null {
    return this.findNew(text, speed) ?? this.findIn(text, this.options.provider.olderVoiceAt(text, speed))
  }

  /** The clip that was chosen from all tries. */
  findBest(text: string, speed: SpeechSpeed): SpeechClip | null {
    return this.findIn(text, this.options.provider.voicesAt(speed).best)
  }

  private findNew(text: string, speed: SpeechSpeed): SpeechClip | null {
    return this.findBest(text, speed) ?? this.findIn(text, this.options.provider.voicesAt(speed).fewer)
  }

  /** Is there any clip, in any speed? */
  hasClip(text: string): boolean {
    return (
      SPEEDS.some((speed) => this.find(text, speed) ?? this.findWorse(text, speed)) ||
      Boolean(this.findFirstHd(text, 'normal') ?? this.findOld(text))
    )
  }

  private findWorse(text: string, speed: SpeechSpeed): SpeechClip | null {
    const voice = this.options.provider.worseVoiceAt(text, speed)
    return voice ? this.findIn(text, voice) : null
  }

  /** The first clips of this voice had one speed, one try and no speed in their name. */
  private findFirstHd(text: string, speed: SpeechSpeed): SpeechClip | null {
    const clip = this.findIn(text, SPEECH_VOICE)
    return clip && speed === 'slow' ? { ...clip, playbackRate: SLOW_RATE } : clip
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
   * What plays for a sentence. With a clip from before it does not wait for a new one, except when that clip reads English
   * with Korean sounds.
   */
  async ensureSentence(text: string, speed: SpeechSpeed, blockId: string | null = null): Promise<SpeechClip | OldClip> {
    const saved = this.find(text, speed)
    if (saved) {
      return saved
    }
    const older = this.findWorse(text, speed) ?? this.findFirstHd(text, speed) ?? this.findOld(text, blockId)
    return older && !hasEnglish(text) ? older : this.makeOr(text, speed, older)
  }

  /** Throws a SpeechError with the reason when there is no clip and none can be made. */
  async ensure(text: string, speed: SpeechSpeed): Promise<SpeechClip> {
    return this.find(text, speed) ?? this.makeOr(text, speed, this.findWorse(text, speed))
  }

  /** The same, but a clip of a voice from before plays only when no new one can be made. */
  async ensureNew(text: string, speed: SpeechSpeed): Promise<SpeechClip> {
    return this.findNew(text, speed) ?? this.makeOr(text, speed, this.find(text, speed))
  }

  /** One word alone, slow. When its clip was chosen from fewer tries, a later play makes it again. */
  async ensureWord(text: string): Promise<SpeechClip> {
    const saved = this.findBest(text, 'slow')
    if (saved) {
      return saved
    }

    const fewer = this.findNew(text, 'slow')
    try {
      return await this.make(text, 'slow', { below: MORE_TRIES_BELOW.word, ...(fewer ? { all: 'now' } : {}) })
    } catch (error) {
      if (fewer) {
        return fewer
      }
      throw error
    }
  }

  /** Waits for room for all tries. Only for a program that nobody waits for. */
  async ensureBest(text: string, speed: SpeechSpeed): Promise<SpeechClip> {
    return this.findBest(text, speed) ?? this.make(text, speed, { below: MORE_TRIES_BELOW.line, all: 'wait' })
  }

  /** A line with a clip from before still plays when no new one can be made. */
  private async makeOr<Older>(text: string, speed: SpeechSpeed, older: Older | null): Promise<SpeechClip | Older> {
    if (older && Date.now() < this.restsUntil) {
      return older
    }

    try {
      return await this.make(text, speed, { below: MORE_TRIES_BELOW.line })
    } catch (error) {
      if (!older) {
        throw error
      }
      if (error instanceof SpeechError && error.reason !== 'no-key') {
        this.restsUntil = Date.now() + REST_MS
      }
      return older
    }
  }

  /** Two devices, or a line and a word with the same text, make one clip. */
  private make(text: string, speed: SpeechSpeed, how: TakeTriesOptions): Promise<SpeechClip> {
    const normalized = normalizeSpeechText(text)
    const name = `${speed} ${normalized}`
    const running = this.inProgress.get(name)
    if (running) {
      return running
    }

    const request = this.create(normalized, speed, how).finally(() => this.inProgress.delete(name))
    this.inProgress.set(name, request)
    return request
  }

  private async create(text: string, speed: SpeechSpeed, how: TakeTriesOptions): Promise<SpeechClip> {
    const { provider, repository, countPaidCall } = this.options
    const tries = await provider.takeTries(how)
    // One, also for three tries: this limit is against a bill, and the free key cannot make one.
    countPaidCall?.()
    const answers = await provider.synthesize(text, speed, tries, how.all === 'wait')
    const chosen = await chooseClip(answers.map(({ audioData }) => audioData))
    const isComplete = chosen?.tries === provider.tries
    // With `all` there is a clip already, so only one from all tries is better.
    if (!chosen || (how.all && !isComplete)) {
      throw new SpeechError('failed')
    }

    const { audioData, durationMs, index, laterMs } = chosen
    const { best, fewer } = provider.voicesAt(speed)
    const voice = isComplete ? best : fewer
    const events = answers[index]!.events.map((event) => ({
      ...event,
      startMs: event.startMs + laterMs,
      endMs: event.endMs + laterMs,
    }))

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
