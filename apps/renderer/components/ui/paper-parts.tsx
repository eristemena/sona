import { squaresIn, squareStyle, toSquares, type Square } from '../../lib/text-squares'
import { cn } from '../../lib/utils'

export interface Paper {
  columns: number
  size: number
  /** The rows that are there from the start. */
  rows: number
}

/** The place for a line. It tells nothing about the line, only the words that are shown can make it larger. */
export function fitPaper(width: number, shown: string[], { isLow, isPhone }: { isLow: boolean; isPhone: boolean }): Paper {
  const wanted = isPhone ? 38 : width < 900 ? 46 : 60
  const fitting = Math.min(20, Math.max(isPhone ? 8 : 10, Math.floor((width - 1) / (wanted - 1))))
  const columns = Math.max(fitting, ...shown.map((word) => squaresIn(toSquares(word))))
  const size = isPhone || columns > fitting ? (width - 1) / columns + 1 : wanted
  const isLarge = shown.length > 7 && width < 900
  return {
    columns,
    size: width > 0 ? size : wanted,
    rows: isLow && fitting <= 8 ? 3 : (isPhone ? 4 : 3) + (isLarge ? 1 : 0),
  }
}

export const paperWidth = ({ columns, size }: Paper) => columns * (size - 1) + 1

export const Frame = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cn('pointer-events-none absolute -bottom-px -left-px -top-px right-0 rounded-[3px] border-2 border-(--edge)', className)}
  />
)

/** A finger needs 44 px. */
export const TouchArea = ({ size }: { size: number }) => (
  <span aria-hidden="true" className="absolute" style={{ inset: Math.min(0, (size - 45) / 2) }} />
)

/** Where the next word comes. */
export const Caret = ({ left }: { left: number }) => (
  <span aria-hidden="true" className="absolute inset-y-[14%] w-0.5 bg-(--red)" style={{ left }} />
)

export const EmptySquares = ({ count, size }: { count: number; size: number }) =>
  Array.from({ length: count }, (_, index) => (
    <span
      aria-hidden="true"
      className="-mr-px shrink-0 border border-(--gridlo)"
      key={`empty ${index}`}
      style={{ width: size, height: size }}
    />
  ))

interface LetterSquareProps {
  className?: string
  isSpoken?: boolean
  size: number
  square: Square
}

export function LetterSquare({ className, isSpoken = false, size, square }: LetterSquareProps) {
  const { kind, start, text } = square
  return (
    <span
      aria-hidden="true"
      className={cn(
        '-mr-px shrink-0 whitespace-pre border text-center font-ko font-bold',
        isSpoken
          ? 'relative border-(--hlb) bg-(--hl) text-(--on-hl)'
          : kind === 'space' || kind === 'empty'
            ? 'border-(--gridlo)'
            : 'border-(--grid)',
        className,
      )}
      data-spoken={isSpoken || undefined}
      data-start={start === -1 ? undefined : start}
      style={squareStyle(square, size, 0.64)}
    >
      {text}
    </span>
  )
}
