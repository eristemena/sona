import type { HeardMeaning, SqliteLineExerciseRepository } from '@sona/data/sqlite/line-exercise-repository'
import type { SqliteLineBreakdownRepository } from '@sona/data/sqlite/line-breakdown-repository'
import { LINES_IN_ROUND } from '@sona/domain/content/build-line'
import {
  canBeExercise,
  isComplete,
  LINES_IN_REQUEST,
  piecesOf,
  type BuiltLine,
  type CheckAnswer,
  type Exercise,
  type ExerciseRound,
  type ExerciseRoundInput,
  type LineToBuild,
  type NextPiece,
} from '@sona/domain/content/exercise'
import { checkExercise } from '@sona/domain/content/exercise-checks'
import { compareLines, findNextPiece } from '@sona/domain/content/exercise-compare'
import type { AskedLanguage, MeaningLanguage } from '@sona/domain/content/meaning-language'
import type { ReadingAudioAsset } from '@sona/domain/content/reading-audio'
import { normalizeSpeechText } from '@sona/domain/content/speech-words'
import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

import { PaidLimitError } from '../limits/paid-limit.js'
import { ClaudeError } from '../providers/claude-error.js'
import type { ClaudeText } from '../providers/claude-text.js'
import { shuffle } from './shuffle.js'

interface ExerciseServiceOptions {
  repository: SqliteLineExerciseRepository
  breakdowns: Pick<SqliteLineBreakdownRepository, 'find'>
  text: Pick<ClaudeText, 'modelId' | 'writeExercises'>
  /** A saved clip, or null. */
  findClip: (line: { blockId: string; korean: string }, speed: SpeechSpeed) => ReadingAudioAsset | null
  getSpeed: () => SpeechSpeed
  findLanguage: (asked: AskedLanguage | undefined) => MeaningLanguage
}

/** Claude is asked for a refused line one more time, because often only the extra particle was not good. */
const MOST_TRIES = 2
/** For a good answer that lacks a part, because Sona did not ask for it at that time. */
const MOST_TRIES_OF_OLD = 3

interface ReadyLine {
  text: string
  id: string
  meaning: string
  exercise: Exercise
}

/** The lines of now, each text once. */
interface Lines {
  ready: ReadyLine[]
  /** Claude never saw them. */
  fresh: HeardMeaning[]
  /** Sona refused the first answer. */
  again: HeardMeaning[]
  /** They are ready too, but a part of the answer is not there. */
  old: HeardMeaning[]
}

const textOf = ({ korean }: { korean: string }) => normalizeSpeechText(korean)

/** Chooses and prepares the lines of "Build from meaning". The answer of a line never leaves it before "Check". */
export class ExerciseService {
  /** The request that runs for a language. */
  private readonly asking = new Map<MeaningLanguage, Promise<unknown>>()

  constructor(private readonly options: ExerciseServiceOptions) {}

  /** For Today. It asks nobody. */
  hasLines(asked?: AskedLanguage): boolean {
    const { again, fresh, ready } = this.listLines(this.options.findLanguage(asked))
    return again.length + fresh.length + ready.length > 0
  }

  /** `failedChecks` are only for the log. */
  async getRound({ language: asked, without }: ExerciseRoundInput): Promise<ExerciseRound & { failedChecks: number[] }> {
    const language = this.options.findLanguage(asked)
    // After the wait another round can ask first, so it looks again each time.
    while (this.asking.has(language)) {
      await this.asking.get(language)
    }

    const before = new Set(without.flatMap((id) => this.options.repository.find(id) ?? []).map(textOf))
    const wanted = pickWanted(this.listLines(language, before))
    let failedChecks: number[] = []
    if (wanted.length > 0) {
      const asking = this.prepare(wanted, language)
      this.asking.set(language, asking.catch(() => undefined))
      try {
        failedChecks = await asking
      } catch (error) {
        const isKnown = error instanceof ClaudeError || error instanceof PaidLimitError
        if (!isKnown || this.listLines(language, before).ready.length === 0) {
          throw error
        }
      } finally {
        this.asking.delete(language)
      }
    }

    const { again, fresh, ready } = this.listLines(language, before)
    const isNew = new Set(wanted.map(textOf))
    const lines = [
      ...ready.filter(({ text }) => isNew.has(text)),
      ...shuffle(ready.filter(({ text }) => !isNew.has(text))),
    ].slice(0, LINES_IN_ROUND)
    const others = this.listLines(language, new Set(lines.map(({ text }) => text)))
    return {
      speed: this.options.getSpeed(),
      language,
      lines: lines
        .sort((a, b) => piecesOf(a.exercise.words).length - piecesOf(b.exercise.words).length)
        .map(toLineToBuild),
      more: pickWanted(others).length > 0 ? null : Math.min(others.ready.length, LINES_IN_ROUND),
      isNothingGood: wanted.length > 0 && lines.length === 0 && again.length + fresh.length > 0,
      failedChecks,
    }
  }

  nextPiece({ form, id, pieces }: BuiltLine): NextPiece {
    const line = this.find(id)
    return line ? findNextPiece(line.exercise, pieces, form) : { kind: 'changed' }
  }

  check({ form, id, pieces }: BuiltLine): CheckAnswer<ReadingAudioAsset> {
    const line = this.find(id)
    if (!line) {
      return { kind: 'changed' }
    }
    const { blockId, contentItemId, exercise, korean, language, lessonTitle, meaning } = line
    const now = this.options.breakdowns.find(blockId, language)
    const speed = this.options.getSpeed()
    return {
      kind: 'line',
      ...compareLines(exercise, korean, pieces, form),
      blockId,
      contentItemId,
      lessonTitle,
      speed,
      clip: this.options.findClip({ blockId, korean }, speed),
      breakdown: now?.korean === korean && now.meaning === meaning ? now.breakdown : null,
    }
  }

  private find(id: string) {
    const line = this.options.repository.find(id)
    const result = line && checkExercise(line, line.answer)
    return line && result && 'exercise' in result ? { ...line, exercise: result.exercise } : null
  }

  /** Saves what Claude wrote, also when it is not good, and gives the numbers of the checks that failed. */
  private async prepare(lines: HeardMeaning[], language: MeaningLanguage): Promise<number[]> {
    const { repository, text } = this.options
    const isGood = (line: HeardMeaning, answer: unknown) => 'exercise' in checkExercise({ ...line, language }, answer)
    // A good answer from before stays until a better one is there.
    const old = new Set(lines.filter((line) => line.saved && isGood(line, line.saved.answer)))
    const answers = await text
      .writeExercises(
        lines.map(({ korean, meaning }) => ({ korean, meaning })),
        language,
      )
      .catch((error: unknown) => {
        // This answer was paid, but nobody can read it.
        if (error instanceof ClaudeError && error.reason === 'failed') {
          old.forEach(({ saved }) => repository.countTry(saved!))
        }
        throw error
      })
    return lines.flatMap((line, index) => {
      const answer = answers[index]
      if (old.has(line) && !(answer && isGood(line, answer))) {
        repository.countTry(line.saved!)
      } else if (answer) {
        repository.save(line, language, { answer, modelId: text.modelId, tries: (line.saved?.tries ?? 0) + 1 })
      }
      const result = answer && checkExercise({ ...line, language }, answer)
      return result && 'failedCheck' in result ? [result.failedCheck] : []
    })
  }

  /** Two lessons can have the same text with another meaning. Then the one that is ready counts. */
  private listLines(language: MeaningLanguage, without = new Set<string>()): Lines {
    const lines: Lines = { ready: [], fresh: [], again: [], old: [] }
    const usable = this.options.repository
      .listLines(language)
      .filter((line) => canBeExercise(line.korean) && !without.has(textOf(line)))

    const seen = new Set<string>()
    const add = (line: HeardMeaning, action: () => void) => {
      if (!seen.has(textOf(line))) {
        seen.add(textOf(line))
        action()
      }
    }
    const refused: HeardMeaning[] = []
    for (const line of usable) {
      const result = line.saved && checkExercise({ ...line, language }, line.saved.answer)
      if (result && 'exercise' in result) {
        const { exercise } = result
        const { id, tries } = line.saved!
        add(line, () => {
          lines.ready.push({ text: textOf(line), id, meaning: line.meaning, exercise })
          if (!isComplete(exercise) && tries < MOST_TRIES_OF_OLD) {
            lines.old.push(line)
          }
        })
      } else if (result && 'failedCheck' in result && line.saved!.tries < MOST_TRIES) {
        refused.push(line)
      }
    }
    usable.filter(({ saved }) => !saved).forEach((line) => add(line, () => lines.fresh.push(line)))
    refused.forEach((line) => add(line, () => lines.again.push(line)))
    return lines
  }
}

/** The lines for one request, by chance: first the ones that Claude never saw, and last the ones that are ready. */
const pickWanted = ({ again, fresh, old }: Lines) =>
  [...shuffle(fresh), ...shuffle(again), ...shuffle(old)].slice(0, LINES_IN_REQUEST)

function toLineToBuild({ exercise: { basicForm, extra, others, right, words }, id, meaning }: ReadyLine): LineToBuild {
  const particles = words.flatMap((word) => word.particles)
  return {
    id,
    meaning,
    words: mixWords(words.map(({ text }) => text)),
    particles: shuffle([...particles, extra].map(({ text }) => text)),
    basicForm,
    forms: shuffle([right, ...others].map(({ form }) => form)),
  }
}

/** Never in the order of the line, when there is another one. */
function mixWords(words: string[]): string[] {
  let mixed = shuffle(words)
  while (new Set(words).size > 1 && mixed.join(' ') === words.join(' ')) {
    mixed = shuffle(words)
  }
  return mixed
}
