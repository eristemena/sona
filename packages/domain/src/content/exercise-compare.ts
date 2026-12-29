import {
  piecesOf,
  type Comparison,
  type Exercise,
  type ExerciseParticle,
  type ExercisePiece,
  type MarkedLine,
  type NextPiece,
} from './exercise.js'
import { splitWords } from './build-line.js'
import { bare, fitsSound } from './particles.js'

/** A word with the particles behind it. A particle at the start of the line has no word. */
interface PlacedWord {
  text: string | null
  particles: string[]
}

/** What differs in a word: all of it, or only its particles. */
type Mark = 'word' | 'particles' | null

const isEqual = (a: ExercisePiece, b: ExercisePiece | undefined) => a.kind === b?.kind && a.text === b.text
const isSameOrder = (a: ExercisePiece[], b: ExercisePiece[]) =>
  a.length === b.length && a.every((piece, index) => isEqual(piece, b[index]))

function readWords(pieces: ExercisePiece[]): PlacedWord[] {
  const words: PlacedWord[] = []
  for (const { kind, text } of pieces) {
    if (kind === 'word') {
      words.push({ text, particles: [] })
    } else if (words.length > 0) {
      words.at(-1)!.particles.push(text)
    } else {
      words.push({ text: null, particles: [text] })
    }
  }
  return words
}

/** The line of the learner beside the line of the lesson. It never says that something is wrong. */
export function compareLines(
  { alsoRight, extra, others, right, words }: Exercise,
  korean: string,
  pieces: ExercisePiece[],
  form: string | null,
): Comparison {
  const lesson = (marks: Mark[] = [], isFormMarked = false) => markLesson(korean, readWords(piecesOf(words)), marks, isFormMarked)
  const nothing = { mayBeRight: false, yours: null, forms: [], particles: [] }
  if (pieces.length === 0 || form === null) {
    return { ...nothing, result: 'shown', lesson: lesson() }
  }

  const hasRightForm = form === right.form
  if (hasRightForm && isSameOrder(pieces, piecesOf(words))) {
    return { ...nothing, result: 'same', lesson: lesson() }
  }

  const mine = readWords(pieces)
  const marks = markWords(mine, readWords(piecesOf(words)))
  const hasExtra = pieces.some(({ kind, text }) => kind === 'particle' && text === extra.text)
  const isKnownRight = hasRightForm && alsoRight.some((line) => isSameOrder(pieces, line))
  const chosen = others.find((other) => other.form === form)
  return {
    result: isKnownRight ? 'right-too' : 'other',
    mayBeRight: !isKnownRight && hasRightForm && !hasExtra && marks.isComplete && mine.every(soundsRight),
    yours: markMine(mine, form, korean, marks.mine, !hasRightForm),
    lesson: lesson(marks.lesson, !hasRightForm),
    forms: chosen ? [chosen, right].map(({ form, means }) => ({ form, means })) : [],
    particles: hasExtra ? explainParticles(mine, words, extra) : [],
  }
}

/** A word that both lines have is marked when it stands in another place among them. */
function markWords(mine: PlacedWord[], lesson: PlacedWord[]) {
  const partner = new Map<number, number>()
  mine.forEach(({ text }, index) => {
    const other = lesson.findIndex((word, place) => word.text === text && ![...partner.values()].includes(place))
    if (text !== null && other >= 0) {
      partner.set(index, other)
    }
  })
  const inLesson = [...partner.values()].sort((a, b) => a - b)
  const marks = { mine: mine.map((): Mark => 'word'), lesson: lesson.map((): Mark => 'word') }
  ;[...partner].forEach(([index, other], place) => {
    if (inLesson[place] !== other) {
      return
    }
    const [a, b] = [mine[index]!.particles, lesson[other]!.particles]
    const mark = a.join('|') === b.join('|') ? null : a.length > 0 && b.length > 0 ? 'particles' : 'word'
    marks.mine[index] = mark
    marks.lesson[other] = mark
  })
  return { ...marks, isComplete: partner.size === lesson.length }
}

function soundsRight({ particles, text }: PlacedWord): boolean {
  let before = text
  return particles.every((particle) => {
    const fits = before !== null && fitsSound(bare(before), { kind: 'particle', text: particle })
    before += particle
    return fits
  })
}

/** The extra one first, then the ones of the lesson at the same word. */
function explainParticles(mine: PlacedWord[], words: Exercise['words'], extra: ExerciseParticle): ExerciseParticle[] {
  const word = mine.find(({ particles }) => particles.includes(extra.text))
  const there = words.find(({ text }) => text === word?.text)?.particles ?? []
  return [extra, ...there]
}

const rangeOf = (start: number, end: number, { particles }: PlacedWord, mark: Mark | undefined): MarkedLine['marks'] =>
  mark ? [{ start: mark === 'word' ? start : end - particles.join('').length, end }] : []

function markMine(words: PlacedWord[], form: string, korean: string, marks: Mark[], isFormMarked: boolean): MarkedLine {
  let text = ''
  const ranges = words.flatMap((word, index) => {
    const start = text.length
    text += `${word.text ?? ''}${word.particles.join('')} `
    return rangeOf(start, text.length - 1, word, marks[index])
  })
  const start = text.length
  text += form
  return {
    text: text + (korean.match(/[.!?…~。？！]+(?=[^\p{L}\p{N}]*$)/u)?.[0] ?? ''),
    marks: isFormMarked ? [...ranges, { start, end: text.length }] : ranges,
    formAt: start,
  }
}

/** The line stays as the lesson writes it, with its signs. */
function markLesson(korean: string, words: PlacedWord[], marks: Mark[], isFormMarked: boolean): MarkedLine {
  const places = splitWords(korean)
  const ranges = words.flatMap((word, index) => {
    const { end, start } = places[index]!
    return rangeOf(start, end, word, marks[index])
  })
  const form = { start: places[words.length]!.start, end: places.at(-1)!.end }
  return { text: korean, marks: isFormMarked ? [...ranges, form] : ranges, formAt: form.start }
}

/** Puts the right piece at the first place that differs. Nothing else goes back, only the extra particle there and what is too much. */
export function findNextPiece({ extra, right, words }: Exercise, pieces: ExercisePiece[], form: string | null): NextPiece {
  const line = piecesOf(words)
  const place = line.findIndex((piece, index) => !isEqual(piece, pieces[index]))
  if (place >= 0) {
    const piece = line[place]!
    const rest = pieces.slice(place)
    if (rest[0]?.kind === 'particle' && rest[0].text === extra.text) {
      rest.shift()
    }
    const later = rest.findIndex((one) => isEqual(piece, one))
    if (later >= 0) {
      rest.splice(later, 1)
    }
    return { kind: 'piece', pieces: [...pieces.slice(0, place), piece, ...rest], place }
  }
  if (pieces.length > line.length) {
    return { kind: 'piece', pieces: line, place: line.length - 1 }
  }
  return form === right.form ? { kind: 'done' } : { kind: 'form', form: right.form }
}
