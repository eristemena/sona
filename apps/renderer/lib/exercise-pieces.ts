import type { ExercisePiece, LineToBuild } from '@sona/domain/content/exercise'

/** The pieces of one line. A piece is known by its number in the mixed rows, which never changes. */
export interface Pieces {
  /** The words, then the particles. */
  tray: ExercisePiece[]
  /** The numbers on the paper, in the order of the line. */
  line: number[]
  /** The red line: so many pieces stand before it. */
  at: number
}

export const startPieces = ({ particles, words }: LineToBuild): Pieces => ({
  tray: [
    ...words.map((text) => ({ kind: 'word' as const, text })),
    ...particles.map((text) => ({ kind: 'particle' as const, text })),
  ],
  line: [],
  at: 0,
})

export const placedPieces = ({ line, tray }: Pieces): ExercisePiece[] => line.map((number) => tray[number]!)

/** At the red line, which goes behind it. */
export function place(pieces: Pieces, number: number): Pieces {
  const { at, line, tray } = pieces
  return !(number in tray) || line.includes(number) ? pieces : { tray, line: line.toSpliced(at, 0, number), at: at + 1 }
}

/** The line closes, and the red line stands there. */
export function takeBack(pieces: Pieces, number: number): Pieces {
  const at = pieces.line.indexOf(number)
  return at === -1 ? pieces : { ...pieces, line: pieces.line.toSpliced(at, 1), at }
}

/** The piece before the red line. */
export const takeBackLast = (pieces: Pieces): Pieces => takeBack(pieces, pieces.line[pieces.at - 1] ?? -1)

export function moveTo(pieces: Pieces, at: number): Pieces {
  return at === pieces.at || at < 0 || at > pieces.line.length ? pieces : { ...pieces, at }
}

export const move = (pieces: Pieces, by: -1 | 1): Pieces => moveTo(pieces, pieces.at + by)

/** The line of a hint, as texts. The new piece is at `newAt`. The buttons on the paper stay there where they can. */
export function putLine(pieces: Pieces, texts: ExercisePiece[], newAt: number): Pieces {
  const isSame = (number: number, { kind, text }: ExercisePiece) =>
    pieces.tray[number]!.kind === kind && pieces.tray[number]!.text === text
  // The pieces that were there first, or the new one could take the number of an equal piece behind it.
  const free = [...pieces.line, ...pieces.tray.keys().filter((number) => !pieces.line.includes(number))]
  const line = texts.map(() => -1)
  const places = texts.map((_, index) => index).filter((index) => index !== newAt)
  for (const index of [...places, newAt]) {
    const found = free.findIndex((number) => isSame(number, texts[index]!))
    line[index] = free.splice(found, 1)[0]!
  }
  return { ...pieces, line, at: newAt + 1 }
}
