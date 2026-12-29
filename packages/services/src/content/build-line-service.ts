import type { HeardLine, SqliteBuildLineRepository } from '@sona/data/sqlite/build-line-repository'
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'
import {
  canBuild,
  LINES_IN_ROUND,
  splitWords,
  type BuildClipInput,
  type BuildLine,
  type BuildRound,
  type BuildRoundInput,
} from '@sona/domain/content/build-line'
import type { AskedLanguage, MeaningLanguage } from '@sona/domain/content/meaning-language'
import type { ReadingAudioAsset } from '@sona/domain/content/reading-audio'
import { normalizeSpeechText } from '@sona/domain/content/speech-words'
import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

import { createUnavailableAsset, orReason, SENTENCE_GONE, toAudioAsset } from './audio-cache-service.js'
import { shuffle } from './shuffle.js'
import type { SpeechClip, SpeechClipService } from './speech-clip-service.js'

interface BuildLineServiceOptions {
  repository: SqliteBuildLineRepository
  contentRepository: Pick<SqliteContentLibraryRepository, 'getReadingBlock'>
  clips: SpeechClipService
  getSpeed: () => SpeechSpeed
  findLanguage: (asked: AskedLanguage | undefined) => MeaningLanguage
}

/** Chooses the lines of "Listen and build". It saves nothing, and to choose asks no other service. */
export class BuildLineService {
  constructor(private readonly options: BuildLineServiceOptions) {}

  /** Today asks each time, so this stops at the first one. */
  hasLines(): boolean {
    return this.take(1, this.listLines('en'), this.options.getSpeed()).length > 0
  }

  getRound({ language: asked, without }: BuildRoundInput): BuildRound<ReadingAudioAsset> {
    const speed = this.options.getSpeed()
    const language = this.options.findLanguage(asked)
    const lines = this.take(LINES_IN_ROUND, shuffle(this.listLines(language, without)), speed)
    const others = this.listLines(language, lines.map(({ blockId }) => blockId))
    return {
      speed,
      language,
      more: this.take(LINES_IN_ROUND, others, speed).length,
      lines: lines.sort((a, b) => splitWords(a.korean).length - splitWords(b.korean).length),
    }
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

  /** Each text once, and none of these lines or their copies. */
  private listLines(language: MeaningLanguage, without: string[] = []): HeardLine[] {
    const lines = this.options.repository.listHeardLines(language)
    const seen = new Set(
      lines.filter(({ blockId }) => without.includes(blockId)).map(({ korean }) => normalizeSpeechText(korean)),
    )
    return lines.filter(({ korean }) => {
      const text = normalizeSpeechText(korean)
      if (seen.has(text) || !canBuild(korean)) {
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
