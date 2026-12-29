import type { ExercisePiece, ExerciseWord, LineParticle } from './exercise.js'

/** A word with the particles behind it. A particle at the start of the line has no word. */
export interface PlacedWord {
  text: string | null
  particles: string[]
}

export const isEqual = (a: ExercisePiece, b: ExercisePiece | undefined) => a.kind === b?.kind && a.text === b.text
export const isSameOrder = (a: ExercisePiece[], b: ExercisePiece[]) =>
  a.length === b.length && a.every((piece, index) => isEqual(piece, b[index]))

export function readWords(pieces: ExercisePiece[]): PlacedWord[] {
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

const asUnclear = (particle: LineParticle): LineParticle => ({ ...particle, without: { kind: 'unclear' } })

/** The one particle that a line lacks, when all else is as in the lesson. Unclear when it can be one of two. */
export function findOnlyMissing(words: ExerciseWord[], line: ExercisePiece[]): LineParticle | null {
  const lesson = words.flatMap(({ particles, text }) => [
    { piece: { kind: 'word' as const, text }, particle: null },
    ...particles.map((particle) => ({ piece: { kind: 'particle' as const, text: particle.text }, particle })),
  ])
  const found = lesson.flatMap(({ particle }, place) => {
    const others = lesson.filter((_, index) => index !== place).map(({ piece }) => piece)
    return particle && isSameOrder(others, line) ? [particle] : []
  })
  return found.length > 1 ? asUnclear(found[0]!) : (found[0] ?? null)
}

/** Which particles the words of a line lack, in any order, and if one stands behind another word than in the lesson. */
export function findMissing(words: ExerciseWord[], line: ExercisePiece[]): { missing: LineParticle[]; hasMoved: boolean } {
  const there = readWords(line)
  const keyOf = (word: string | null, particle: string) => `${word ?? ''}|${particle}`
  const counts = new Map<string, number>()
  for (const { particles, text } of there) {
    particles.forEach((particle) => counts.set(keyOf(text, particle), (counts.get(keyOf(text, particle)) ?? 0) + 1))
  }

  const lesson = words
    // A word that is not there takes its particles with it.
    .filter(({ text }) => there.some((word) => word.text === text))
    .flatMap(({ particles, text }) => particles.map((particle) => ({ key: keyOf(text, particle.text), particle })))
  const missing = lesson.flatMap(({ key, particle }, index) => {
    const isKey = (one: { key: string }) => one.key === key
    const count = counts.get(key) ?? 0
    const lacks = lesson.filter(isKey).length - count
    if (lesson.slice(0, index).filter(isKey).length >= lacks) {
      return []
    }
    // The same word is there two times, and nobody knows which one lacks it.
    return [count > 0 ? asUnclear(particle) : particle]
  })
  return { missing, hasMoved: [...counts].some(([key, count]) => count > lesson.filter((one) => one.key === key).length) }
}
