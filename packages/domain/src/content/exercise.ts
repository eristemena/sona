import { wordsOfLine } from './breakdown.js'
import type { SpeechSpeed } from '../settings/study-preferences.js'
import type { ShownBreakdown } from './breakdown.js'
import type { FormKind, OtherKind } from './exercise-forms.js'
import { hasKorean } from './korean-text.js'
import type { AskedLanguage, MeaningLanguage } from './meaning-language.js'
import type { PlayableReadingAudioAsset } from './reading-audio.js'

/** "Build from meaning": the learner sees what a line means, and makes the line from its pieces. */

const FEWEST_WORDS = 2
const MOST_WORDS = 8
/** One request to Claude. A round has as many. */
export const LINES_IN_REQUEST = 5
/** With the extra particle they have the keys 1 to 9 and 0. */
export const MOST_PIECES = 9

/** The number of the form of a saved answer, for a later version that changes it. */
export const EXERCISE_FORM = 1

/** What Claude gets of a line. */
export interface LineToPrepare {
  korean: string
  meaning: string
}

export interface ExerciseLine extends LineToPrepare {
  language: MeaningLanguage
}

/** A word without its particles, or one particle. */
export interface ExercisePiece {
  kind: 'word' | 'particle'
  text: string
}

export interface ExerciseParticle {
  text: string
  /** What it does in this line, in a few words. */
  does: string
}

export const WITHOUT_KINDS = ['same', 'changes', 'needed', 'unclear'] as const

/** What the line says when only this particle is left out. `needed`: it is no natural Korean then. */
export type WithoutParticle = { kind: 'same' } | WithoutChange

export type WithoutChange =
  | { kind: 'needed' | 'unclear' }
  /** The meaning of the whole line then. */
  | { kind: 'changes'; newMeaning: string }

export interface LineParticle extends ExerciseParticle {
  /** Null when Claude was never asked for it: the line was prepared before 034. */
  without: WithoutParticle | null
}

export interface ExerciseWord {
  text: string
  particles: LineParticle[]
}

export interface VerbForm<Kind = FormKind> {
  form: string
  kind: Kind
  means: string
}

/** A prepared line. Every part of it passed the checks. */
export interface Exercise {
  /** Each word before the verb. */
  words: ExerciseWord[]
  basicForm: string
  right: VerbForm
  others: VerbForm<OtherKind>[]
  extra: ExerciseParticle
  /** Other orders, and lines without a particle or a word. Always with the right form. */
  alsoRight: ExercisePiece[][]
}

/** 거예요 is no noun here, and 아니에요 is an adjective. */
const NOUN_AT_END = /(이에요|예요|입니다|이야)$/
const NO_NOUN_AT_END = /(거예요|것입니다|아니에요)$/
/** A space after the sign, or 3.5 would be two sentences. */
const TWO_SENTENCES = /[.!?…。？！]["'”’»)\]]*\s+\S/

/** What Sona can see alone, for free. Claude can still say that the line does not fit. */
export function canBeExercise(korean: string): boolean {
  const words = wordsOfLine(korean)
  const last = words.at(-1) ?? ''
  return (
    words.length >= FEWEST_WORDS &&
    words.length <= MOST_WORDS &&
    hasKorean(korean) &&
    !/\p{Script=Latin}/u.test(korean) &&
    !TWO_SENTENCES.test(korean.trim()) &&
    (!NOUN_AT_END.test(last) || NO_NOUN_AT_END.test(last))
  )
}

/** The pieces of the line of the lesson, in their order. */
export const piecesOf = (words: ExerciseWord[]): ExercisePiece[] =>
  words.flatMap(({ particles, text }) => [
    { kind: 'word' as const, text },
    ...particles.map((particle) => ({ kind: 'particle' as const, text: particle.text })),
  ])

/** Claude was asked for each part of it. A line that is not complete can still be used. */
export const isComplete = ({ words }: Exercise): boolean =>
  words.every(({ particles }) => particles.every(({ without }) => without !== null))

/** A line on the page before "Check". The answer is nowhere in it. */
export interface LineToBuild {
  /** Of the prepared line, not of the line in the lesson. */
  id: string
  meaning: string
  /** All of them are mixed. */
  words: string[]
  particles: string[]
  basicForm: string
  forms: string[]
}

export interface ExerciseRoundInput {
  /** The lines of the round before. */
  without: string[]
  language: AskedLanguage
}

export interface ExerciseRound<Clip = PlayableReadingAudioAsset> {
  /** Null when there is no line. */
  id: string | null
  speed: SpeechSpeed
  language: MeaningLanguage
  /** Few pieces first. */
  lines: LineToBuild[]
  /** The number of the line where the learner is. */
  place: number
  /** The answer for this line, when the learner checked it before. */
  answer: CheckedLine<Clip> | null
  /** How many lines another round would have. Null when Claude must prepare some of them. */
  more: number | null
  /** Claude found no good line in this request, and another one can have some. */
  isNothingGood: boolean
}

/** What stands on the paper. No pieces and no form: the learner wants to see the line. */
export interface CheckedPieces {
  pieces: ExercisePiece[]
  form: string | null
}

export interface BuiltLine extends CheckedPieces {
  id: string
}

export interface LineToCheck extends BuiltLine {
  /** The open round, which then stays at this line. A page from before 036 does not say it. */
  round?: string
}

export interface ExerciseStep {
  round: string
  /** The line that starts now, with an empty paper. Null: the round is over. */
  line: string | null
}

/** For the end of the round. Null when the round is not open any more. */
export type ExerciseStepResult = Pick<ExerciseRound, 'more'> | null

export type NextPiece =
  /** The paper after the hint, and the place of the piece that is new there. */
  | { kind: 'piece'; pieces: ExercisePiece[]; place: number }
  | { kind: 'form'; form: string }
  | { kind: 'done' }
  /** The line was edited and prepared again, or it is gone. */
  | { kind: 'changed' }

/** A line with the parts that differ from the other line, each from its first letter to behind its last one. */
export interface MarkedLine {
  text: string
  marks: Array<{ start: number; end: number }>
  /** Where its verb starts. It stays together on the paper. */
  formAt: number
}

/** The particle that Sona speaks about when the line of the learner lacks one. */
export type MissingParticle = { text: string } & WithoutChange

export interface Comparison {
  result: 'same' | 'right-too' | 'other' | 'shown'
  /** Sona knows no reason why the line of the learner is not right. */
  mayBeRight: boolean
  /** Null when there is only one line to show. */
  yours: MarkedLine | null
  lesson: MarkedLine
  /** What both forms mean, when they differ. */
  forms: Array<{ form: string; means: string }>
  /** What the particles do, when the extra one is in the line. */
  particles: ExerciseParticle[]
  missing: MissingParticle | null
}

export interface CheckedLine<Clip = PlayableReadingAudioAsset> extends Comparison {
  kind: 'line'
  blockId: string
  contentItemId: string
  lessonTitle: string
  /** Of the clip. */
  speed: SpeechSpeed
  /** Null: the page asks for it. */
  clip: Clip | null
  /** The saved one. */
  breakdown: ShownBreakdown | null
}

export type CheckAnswer<Clip = PlayableReadingAudioAsset> = CheckedLine<Clip> | { kind: 'changed' }
