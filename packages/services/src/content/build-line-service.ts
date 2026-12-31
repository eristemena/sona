import { randomUUID } from 'node:crypto'

import type { HeardLine, SqliteBuildLineRepository } from '@sona/data/sqlite/build-line-repository'
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'
import type { SavedListenRound, SqliteListenRoundRepository } from '@sona/data/sqlite/listen-round-repository'
import {
  canBuild,
  LINES_IN_ROUND,
  splitWords,
  type BuildClipInput,
  type BuildLine,
  type BuildRound,
  type BuildRoundInput,
  type BuildStep,
} from '@sona/domain/content/build-line'
import type { WaitingRound } from '@sona/domain/content/home-dashboard'
import type { AskedLanguage, MeaningLanguage } from '@sona/domain/content/meaning-language'
import type { ReadingAudioAsset } from '@sona/domain/content/reading-audio'
import { normalizeSpeechText } from '@sona/domain/content/speech-words'
import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

import { createUnavailableAsset, orReason, SENTENCE_GONE, toAudioAsset } from './audio-cache-service.js'
import { shuffle } from './shuffle.js'
import type { SpeechClip, SpeechClipService } from './speech-clip-service.js'

interface BuildLineServiceOptions {
  repository: SqliteBuildLineRepository
  rounds: SqliteListenRoundRepository
  contentRepository: Pick<SqliteContentLibraryRepository, 'getReadingBlock'>
  clips: SpeechClipService
  getSpeed: () => SpeechSpeed
  findLanguage: (asked: AskedLanguage | undefined) => MeaningLanguage
}

const textOf = ({ korean }: { korean: string }) => normalizeSpeechText(korean)
const isOver = ({ lines, place }: SavedListenRound) => place >= lines.length

/** Chooses the lines of "Listen and build", and keeps the round until its end. To choose asks no other service. */
export class BuildLineService {
  constructor(private readonly options: BuildLineServiceOptions) {}

  /** Today asks each time, so this stops at the first one. */
  hasLines(): boolean {
    return this.take(1, this.listLines('en'), this.options.getSpeed()).length > 0
  }

  /** For Today. It starts no round, saves nothing, makes no clip and asks nobody. */
  findWaitingRound(): WaitingRound | null {
    // The language is only for the translations.
    const open = this.findOpenLines('en')
    return open && { line: open.lines.indexOf(open.now) + 1, lineCount: open.lines.length }
  }

  /** The open round, or a new one. */
  getRound({ language: asked, without }: BuildRoundInput): BuildRound<ReadingAudioAsset> {
    const { getSpeed, findLanguage, rounds } = this.options
    const speed = getSpeed()
    const language = findLanguage(asked)
    const open = this.findOpenLines(language)
    if (open && !open.lines.every(({ line }) => without.includes(line.blockId))) {
      const { lines, now, saved } = open
      return {
        ...this.toRound(lines.map(({ line }) => ({ ...line, clip: this.findClip(line, speed) })), speed, language),
        id: saved.id,
        place: lines.indexOf(now),
        isShown: saved.isShown && now.place === saved.place,
      }
    }
    if (open) {
      // The page finished it, but that did not arrive here.
      this.goTo({ round: open.saved.id, line: null, isShown: false })
    }

    const last = rounds.find()?.lines ?? []
    const lastTexts = new Set(last.map(textOf))
    // By their text too, because a line of the round before can be gone, and its copy in another lesson not.
    const textsBefore = last.filter(({ blockId }) => without.includes(blockId)).map(textOf)
    const usable = shuffle(this.listLines(language, without, textsBefore))
    const lines = this.take(
      LINES_IN_ROUND,
      [...usable.filter((line) => !lastTexts.has(textOf(line))), ...usable.filter((line) => lastTexts.has(textOf(line)))],
      speed,
    ).sort((a, b) => splitWords(a.korean).length - splitWords(b.korean).length)
    // A round without a line is no round, and the last one stays known.
    const id = lines.length > 0 ? randomUUID() : null
    if (id) {
      rounds.start({ id, lines, startedAt: Date.now() })
    }
    return { ...this.toRound(lines, speed, language), id, place: 0, isShown: false }
  }

  /** Saves where the learner is in the open round. */
  goTo({ isShown, line, round }: BuildStep): void {
    const saved = this.options.rounds.find()
    if (saved?.id !== round) {
      return
    }
    const place = line === null ? saved.lines.length : saved.lines.findIndex(({ blockId }) => blockId === line)
    if (place !== -1) {
      this.options.rounds.goTo(round, place, line !== null && isShown)
    }
  }

  private toRound(lines: Array<BuildLine<ReadingAudioAsset>>, speed: SpeechSpeed, language: MeaningLanguage) {
    const others = this.listLines(language, lines.map(({ blockId }) => blockId))
    return { speed, language, lines, more: this.take(LINES_IN_ROUND, others, speed).length }
  }

  /**
   * The lines of the open round that are still as they were. Null when the round is over, or when no line is left to go
   * on with. They come by their id, because the list for a new round can have the copy of another lesson.
   */
  private findOpenLines(language: MeaningLanguage) {
    const saved = this.options.rounds.find()
    if (!saved || isOver(saved)) {
      return null
    }
    const lines = saved.lines.flatMap((before, place) => {
      const line = this.options.repository.findLine(before.blockId, language)
      return line && textOf(line) === textOf(before) && canBuild(line.korean) ? [{ line, place }] : []
    })
    const now = lines.find(({ place }) => place >= saved.place)
    return now ? { saved, lines, now } : null
  }

  /** The first lines that have a clip in this speed. No clip is made for it. */
  private take(count: number, lines: HeardLine[], speed: SpeechSpeed): Array<BuildLine<ReadingAudioAsset>> {
    const taken: Array<BuildLine<ReadingAudioAsset>> = []
    for (const line of lines) {
      const clip = this.options.clips.find(line.korean, speed)
      if (clip && taken.push({ ...line, clip: toAsset(line, clip) }) === count) {
        break
      }
    }
    return taken
  }

  /** The saved clip of a line, or null. */
  findClip(line: Pick<HeardLine, 'blockId' | 'korean'>, speed: SpeechSpeed): ReadingAudioAsset | null {
    const clip = this.options.clips.find(line.korean, speed)
    return clip && toAsset(line, clip)
  }

  /** The clip of the text on the page. A clip is only made for a line that still has this text. */
  async ensureClip({ blockId, korean, speed }: BuildClipInput): Promise<ReadingAudioAsset> {
    const { clips, contentRepository } = this.options
    const saved = clips.find(korean, speed)
    if (saved) {
      return toAsset({ blockId, korean }, saved)
    }

    const block = contentRepository.getReadingBlock(blockId)
    if (!block) {
      return createUnavailableAsset(blockId, SENTENCE_GONE)
    }
    if (normalizeSpeechText(block.korean) !== normalizeSpeechText(korean)) {
      return createUnavailableAsset(blockId, 'This line was changed.')
    }
    return orReason(blockId, async () => toAsset({ blockId, korean }, await clips.ensure(korean, speed)))
  }

  /** Each text once, and none of these lines, their copies or these texts. */
  private listLines(language: MeaningLanguage, without: string[] = [], textsBefore: string[] = []): HeardLine[] {
    const lines = this.options.repository.listHeardLines(language)
    const seen = new Set([...textsBefore, ...lines.filter(({ blockId }) => without.includes(blockId)).map(textOf)])
    return lines.filter((line) => {
      const text = textOf(line)
      if (seen.has(text) || !canBuild(line.korean)) {
        return false
      }
      seen.add(text)
      return true
    })
  }
}

const toAsset = ({ blockId, korean }: Pick<HeardLine, 'blockId' | 'korean'>, clip: SpeechClip) =>
  toAudioAsset(
    {
      id: blockId,
      korean,
      tokens: splitWords(korean).map(({ end, start }, index) => ({ index, surface: korean.slice(start, end) })),
    },
    clip,
  )
