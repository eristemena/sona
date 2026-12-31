import { randomUUID } from 'node:crypto'

import type { SavedRound, SqliteExerciseRoundRepository } from '@sona/data/sqlite/exercise-round-repository'
import type { HeardMeaning, PreparedLine, SqliteLineExerciseRepository } from '@sona/data/sqlite/line-exercise-repository'
import type { SqliteLineBreakdownRepository } from '@sona/data/sqlite/line-breakdown-repository'
import { LINES_IN_ROUND } from '@sona/domain/content/build-line'
import {
  canBeExercise,
  isComplete,
  LINES_IN_REQUEST,
  piecesOf,
  type BuiltLine,
  type CheckAnswer,
  type CheckedLine,
  type CheckedPieces,
  type Exercise,
  type ExerciseRound,
  type ExerciseRoundInput,
  type ExerciseStep,
  type ExerciseStepResult,
  type LineToBuild,
  type LineToCheck,
  type NextPiece,
} from '@sona/domain/content/exercise'
import { checkExercise } from '@sona/domain/content/exercise-checks'
import { compareLines, findNextPiece } from '@sona/domain/content/exercise-compare'
import type { AskedLanguage, MeaningLanguage } from '@sona/domain/content/meaning-language'
import type { WaitingRound } from '@sona/domain/content/home-dashboard'
import type { ReadingAudioAsset } from '@sona/domain/content/reading-audio'
import { normalizeSpeechText } from '@sona/domain/content/speech-words'
import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

import { PaidLimitError } from '../limits/paid-limit.js'
import { ClaudeError } from '../providers/claude-error.js'
import type { ClaudeText } from '../providers/claude-text.js'
import { shuffle } from './shuffle.js'

interface ExerciseServiceOptions {
  repository: SqliteLineExerciseRepository
  rounds: SqliteExerciseRoundRepository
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
  createdAt: number
}

type GoodLine = PreparedLine & { exercise: Exercise }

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
const isOver = ({ lineIds, place }: SavedRound) => place >= lineIds.length
const isExpected = (error: unknown) => error instanceof ClaudeError || error instanceof PaidLimitError

/** For the log of the server. Never a text of a line. */
export type ExerciseProblem = { failedChecks: number[] } | { reason: string }

type Round = ExerciseRound<ReadingAudioAsset>

/** Chooses and prepares the lines of "Build from meaning". The answer of a line never leaves it before "Check". */
export class ExerciseService {
  log: (problem: ExerciseProblem) => void = () => undefined

  /** The request that runs for a language, with the texts of its lines. A new answer gives a line a new id. */
  private readonly asking = new Map<MeaningLanguage, { done: Promise<unknown>; texts: Set<string> }>()
  /** The round that starts. A page that opens again in the meantime gets the same one. */
  private readonly starting = new Map<MeaningLanguage, Promise<Round>>()

  constructor(private readonly options: ExerciseServiceOptions) {}

  /** For Today. It asks nobody. */
  hasLines(asked?: AskedLanguage): boolean {
    const { again, fresh, ready } = this.listLines(this.options.findLanguage(asked))
    return again.length + fresh.length + ready.length > 0
  }

  /** For Today. It starts no round, saves nothing and asks nobody. */
  findWaitingRound(asked?: AskedLanguage): WaitingRound | null {
    const open = this.findOpenLines(this.options.findLanguage(asked))
    return open && { line: open.lines.indexOf(open.now) + 1, lineCount: open.lines.length }
  }

  /** The open round, or a new one. */
  async getRound({ language: asked, without }: ExerciseRoundInput): Promise<Round> {
    const language = this.options.findLanguage(asked)
    const open = this.findOpen(language)
    if (open && !open.lines.every(({ id }) => without.includes(id))) {
      return open
    }
    if (open) {
      // The page finished it, but that did not arrive here.
      this.goTo({ round: open.id!, line: null })
    }

    let starting = this.starting.get(language)
    if (!starting) {
      starting = this.start(language, without).finally(() => this.starting.delete(language))
      this.starting.set(language, starting)
    }
    return starting
  }

  /** Saves where the learner is in the open round. */
  goTo({ line, round }: ExerciseStep): ExerciseStepResult {
    const saved = this.options.rounds.find(round)
    const place = line === null ? saved?.lineIds.length : saved?.lineIds.indexOf(line)
    if (!saved || isOver(saved) || place === undefined || place === -1) {
      return null
    }
    this.options.rounds.savePlace(round, place, null)
    return { more: this.countMore(saved.language, this.textsOf(saved.lineIds)) }
  }

  nextPiece({ form, id, pieces }: BuiltLine): NextPiece {
    const line = this.find(id)
    return line ? findNextPiece(line.exercise, pieces, form) : { kind: 'changed' }
  }

  check({ form, id, pieces, round }: LineToCheck): CheckAnswer<ReadingAudioAsset> {
    const line = this.find(id)
    if (!line) {
      return { kind: 'changed' }
    }
    const saved = round === undefined ? null : this.options.rounds.find(round)
    if (saved && !isOver(saved) && saved.lineIds.includes(id)) {
      this.options.rounds.savePlace(saved.id, saved.lineIds.indexOf(id), { pieces, form })
    }
    return this.compare(line, { pieces, form })
  }

  /** Only for tests: Claude has nothing to write. */
  async whenDone(): Promise<void> {
    while (this.asking.size > 0) {
      await Promise.all([...this.asking.values()].map(({ done }) => done))
    }
  }

  private compare(line: GoodLine, { form, pieces }: CheckedPieces): CheckedLine<ReadingAudioAsset> {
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

  private find(id: string): GoodLine | null {
    const line = this.options.repository.find(id)
    const result = line && checkExercise(line, line.answer)
    return line && result && 'exercise' in result ? { ...line, exercise: result.exercise } : null
  }

  private textsOf(ids: string[]): Set<string> {
    return new Set(ids.flatMap((id) => this.options.repository.find(id) ?? []).map(textOf))
  }

  /** The lines of the open round that are still there. Null when the round is over, or when no line is left to go on with. */
  private findOpenLines(language: MeaningLanguage) {
    const saved = this.options.rounds.findLast(language)
    if (!saved || isOver(saved)) {
      return null
    }
    const lines = saved.lineIds.flatMap((id, place) => {
      const line = this.find(id)
      return line ? [{ line, place }] : []
    })
    const now = lines.find(({ place }) => place >= saved.place)
    return now ? { saved, lines, now } : null
  }

  private findOpen(language: MeaningLanguage): Round | null {
    const open = this.findOpenLines(language)
    if (!open) {
      return null
    }
    const { lines, now, saved } = open
    return {
      id: saved.id,
      speed: this.options.getSpeed(),
      language,
      lines: lines.map(({ line }) => toLineToBuild(line)),
      place: lines.indexOf(now),
      answer: saved.checked && now.place === saved.place ? this.compare(now.line, saved.checked) : null,
      more: this.countMore(language, this.textsOf(saved.lineIds)),
      isNothingGood: false,
    }
  }

  private async start(language: MeaningLanguage, without: string[]): Promise<Round> {
    const { getSpeed, repository, rounds } = this.options
    const last = rounds.findLast(language)
    const before = this.textsOf(without)
    const lastTexts = this.textsOf(last?.lineIds ?? [])
    // Newer than this: no round had it.
    const since = last?.startedAt ?? Date.now()
    const listOthers = () => this.listLines(language, new Set([...before, ...lastTexts]))
    const listReady = (lines: Lines) => {
      const asked = this.asking.get(language)?.texts
      return lines.ready.filter(({ text }) => !asked?.has(text))
    }
    const isShort = () => listReady(listOthers()).length < LINES_IN_ROUND

    if (isShort()) {
      await this.asking.get(language)?.done
    }
    const wanted = isShort() ? pickWanted(this.listLines(language, before), lastTexts) : []
    let isAnswered = true
    if (wanted.length > 0) {
      try {
        await this.ask(wanted, language)
      } catch (error) {
        if (!isExpected(error) || this.listLines(language, before).ready.length === 0) {
          throw error
        }
        isAnswered = false
      }
    }

    const all = this.listLines(language, before)
    const rank = ({ createdAt, exercise, text }: ReadyLine) =>
      (lastTexts.has(text) ? 4 : 0) + (isComplete(exercise) ? 0 : 2) + (createdAt >= since ? 0 : 1)
    const lines = shuffle(listReady(all))
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, LINES_IN_ROUND)
      .sort((a, b) => piecesOf(a.exercise.words).length - piecesOf(b.exercise.words).length)
    const texts = new Set(lines.map(({ text }) => text))
    const id = lines.length > 0 ? randomUUID() : null
    if (id) {
      const lineIds = lines.map((line) => line.id)
      rounds.start({ id, language, lineIds, startedAt: Date.now() })
      if (isAnswered) {
        // An edited line can have the row of a line of this round, and its new answer would take the place of the old one.
        const blocks = new Set(lineIds.flatMap((one) => repository.find(one)?.blockId ?? []))
        this.prepareNext(pickWanted(this.listLines(language, texts, blocks)), language)
      }
    }
    return {
      id,
      speed: getSpeed(),
      language,
      lines: lines.map(toLineToBuild),
      place: 0,
      answer: null,
      more: this.countMore(language, texts),
      isNothingGood: wanted.length > 0 && lines.length === 0 && all.again.length + all.fresh.length > 0,
    }
  }

  /** How many lines a round after the one with these texts has. Null when Claude must prepare some of them. */
  private countMore(language: MeaningLanguage, texts: Set<string>): number | null {
    const others = this.listLines(language, texts)
    const asked = this.asking.get(language)?.texts
    const ready = others.ready.filter(({ text }) => !asked?.has(text)).length
    if (ready >= LINES_IN_ROUND) {
      return LINES_IN_ROUND
    }
    return asked || pickWanted(others).length > 0 ? null : ready
  }

  /** While the learner builds. A failure is only in the log, and the next round tries again. */
  private prepareNext(lines: HeardMeaning[], language: MeaningLanguage): void {
    if (lines.length > 0 && !this.asking.has(language)) {
      this.ask(lines, language).catch((error: unknown) =>
        this.log({ reason: error instanceof ClaudeError ? error.reason : error instanceof Error ? error.constructor.name : 'unknown' }),
      )
    }
  }

  /** One request at a time for each language. */
  private ask(lines: HeardMeaning[], language: MeaningLanguage): Promise<void> {
    const asking = this.prepare(lines, language)
      .then((failedChecks) => {
        if (failedChecks.length > 0) {
          this.log({ failedChecks })
        }
      })
      .finally(() => this.asking.delete(language))
    this.asking.set(language, { done: asking.catch(() => undefined), texts: new Set(lines.map(textOf)) })
    return asking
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
  private listLines(language: MeaningLanguage, without = new Set<string>(), withoutBlocks = new Set<string>()): Lines {
    const lines: Lines = { ready: [], fresh: [], again: [], old: [] }
    const usable = this.options.repository
      .listLines(language)
      .filter((line) => canBeExercise(line.korean) && !without.has(textOf(line)) && !withoutBlocks.has(line.blockId))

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
        const { createdAt, id, tries } = line.saved!
        add(line, () => {
          lines.ready.push({ text: textOf(line), id, meaning: line.meaning, exercise, createdAt })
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
const pickWanted = ({ again, fresh, old }: Lines, lateTexts = new Set<string>()) =>
  [...shuffle(fresh), ...shuffle(again), ...shuffle(old)]
    .sort((a, b) => Number(lateTexts.has(textOf(a))) - Number(lateTexts.has(textOf(b))))
    .slice(0, LINES_IN_REQUEST)

function toLineToBuild({
  exercise: { basicForm, extra, others, right, words },
  id,
  meaning,
}: Pick<ReadyLine, 'exercise' | 'id' | 'meaning'>): LineToBuild {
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
