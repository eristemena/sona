import type { ReactNode } from 'react'

import type { BuildLine, LineWord } from '@sona/domain/content/build-line'

import type { Words } from '../../lib/build-words'
import { copySentences } from '../../lib/copy-sentences'
import { layOutSquares, splitRow, toSquares, type Square } from '../../lib/text-squares'
import { cn } from '../../lib/utils'

/** A free place looks the same for each word. */
const FREE_SQUARES = 2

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
  const columns = Math.max(fitting, ...shown.map((word) => toSquares(word).length))
  const size = isPhone || columns > fitting ? (width - 1) / columns + 1 : wanted
  const isLarge = shown.length > 7 && width < 900
  return {
    columns,
    size: width > 0 ? size : wanted,
    rows: isLow && fitting <= 8 ? 3 : (isPhone ? 4 : 3) + (isLarge ? 1 : 0),
  }
}

export const paperWidth = ({ columns, size }: Paper) => columns * (size - 1) + 1

interface LinePaperProps {
  className?: string
  paper: Paper
  /** The words that are placed. Null before they are shown. */
  words: Words | null
  /** The real line, when the learner may see it. */
  line: BuildLine | null
  /** The word that the voice says now. */
  spoken: LineWord | null
  onTakeBack: (number: number) => void
}

export function LinePaper({ className, line, onTakeBack, paper, spoken, words }: LinePaperProps) {
  const { columns, size } = paper
  const rows = line
    ? layOutSquares(line.korean, columns, true).map((row) => renderLineRow(row))
    : layOutWords(words, columns).map(({ caretAt, parts, used }) => (
        <>
          {parts.map((part, index) =>
            part.kind === 'space' ? (
              <EmptySquares count={1} key={`space ${index}`} size={size} />
            ) : (
              <PlaceOnPaper key={part.place} onTakeBack={onTakeBack} part={part} size={size} words={words!} />
            ),
          )}
          <EmptySquares count={columns - used} size={size} />
          {caretAt === null ? null : <Caret left={caretAt * (size - 1) + 7} />}
        </>
      ))
  while (rows.length < paper.rows) {
    rows.push(<EmptySquares count={columns} size={size} />)
  }

  const content = rows.map((row, index) => (
    <span className="relative flex" key={index} style={{ height: size }}>
      {row}
    </span>
  ))
  const style = { width: paperWidth(paper) }

  return line ? (
    <p
      className={cn('grid shrink-0', className)}
      data-sentence={line.korean}
      lang="ko"
      onCopy={copySentences}
      style={style}
    >
      <span className="sr-only select-none">{line.korean}</span>
      <span aria-hidden="true" className="contents">
        {content}
      </span>
    </p>
  ) : (
    <div aria-hidden={words ? undefined : true} aria-label="Your line" className={cn('grid shrink-0', className)} role="group" style={style}>
      {content}
    </div>
  )

  function renderLineRow(row: Square[]): ReactNode {
    return splitRow(row, spoken?.start ?? -1, spoken?.end ?? -1).flatMap(({ isMarked, squares }, part) =>
      squares.map((square, index) => (
        <LetterSquare isSpoken={isMarked} key={`${part}-${index}`} size={size} square={square} />
      )),
    )
  }
}

type Part =
  | { kind: 'space' }
  | { kind: 'word'; place: number; number: number; squares: Square[] }
  | { kind: 'free'; place: number; hasCaret: boolean }

interface Row {
  parts: Part[]
  used: number
  caretAt: number | null
}

/** The placed words in rows. After the last one, nothing says how many places are free. */
function layOutWords(words: Words | null, columns: number): Row[] {
  const rows: Row[] = [{ parts: [], used: 0, caretAt: null }]
  if (!words) {
    return rows
  }

  const { places, tray } = words
  const firstFree = places.indexOf(null)
  const last = places.findLastIndex((number) => number !== null)
  places.slice(0, last + 1).forEach((number, place) => {
    const part: Part =
      number === null
        ? { kind: 'free', place, hasCaret: place === firstFree }
        : { kind: 'word', place, number, squares: toSquares(tray[number]!) }
    const length = part.kind === 'word' ? part.squares.length : FREE_SQUARES
    let row = rows.at(-1)!
    if (row.used > 0 && row.used + 1 + length > columns) {
      row = { parts: [], used: 0, caretAt: null }
      rows.push(row)
    }
    if (row.used > 0) {
      row.parts.push({ kind: 'space' })
      row.used += 1
    }
    row.parts.push(part)
    row.used += length
  })

  if (firstFree > last) {
    const { used } = rows.at(-1)!
    const at = used === 0 ? 0 : used + 1
    if (at < columns) {
      rows.at(-1)!.caretAt = at
    } else {
      rows.push({ parts: [], used: 0, caretAt: 0 })
    }
  }
  return rows
}

function PlaceOnPaper({
  onTakeBack,
  part,
  size,
  words: { kept, places, tray },
}: {
  onTakeBack: (number: number) => void
  part: Exclude<Part, { kind: 'space' }>
  size: number
  words: Words
}) {
  const place = `place ${part.place + 1} of ${places.length}`
  if (part.kind === 'free') {
    return (
      <span className="relative flex">
        <span className="sr-only">{place}, free</span>
        <EmptySquares count={FREE_SQUARES} size={size} />
        <Frame className="border-dashed" />
        {part.hasCaret ? <Caret left={9} /> : null}
      </span>
    )
  }

  const text = tray[part.number]!
  const content = (
    <>
      <span className="sr-only">
        <span lang="ko">{text}</span>, {place}
      </span>
      {part.squares.map((square, index) => (
        <LetterSquare key={index} size={size} square={square} />
      ))}
    </>
  )
  // A word that stays is written now.
  if (part.place < kept) {
    return (
      <span className="relative flex" data-place={text}>
        {content}
      </span>
    )
  }
  return (
    <button
      className="relative flex rounded-[3px] hover:bg-(--gridlo)"
      data-number={part.number}
      data-place={text}
      onClick={() => onTakeBack(part.number)}
      type="button"
    >
      {content}
      <Frame />
      {/* A finger needs 44 px. */}
      <span aria-hidden="true" className="absolute" style={{ inset: Math.min(0, (size - 45) / 2) }} />
    </button>
  )
}

const Frame = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cn('pointer-events-none absolute -bottom-px -left-px -top-px right-0 rounded-[3px] border-2 border-(--edge)', className)}
  />
)

/** Where the next word comes. */
const Caret = ({ left }: { left: number }) => (
  <span aria-hidden="true" className="absolute inset-y-[14%] w-0.5 bg-(--red)" style={{ left }} />
)

const EmptySquares = ({ count, size }: { count: number; size: number }) =>
  Array.from({ length: count }, (_, index) => (
    <span
      aria-hidden="true"
      className="-mr-px shrink-0 border border-(--gridlo)"
      key={`empty ${index}`}
      style={{ width: size, height: size }}
    />
  ))

function LetterSquare({ isSpoken = false, size, square: { kind, start, text } }: { isSpoken?: boolean; size: number; square: Square }) {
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
      )}
      data-spoken={isSpoken || undefined}
      data-start={start === -1 ? undefined : start}
      style={{ width: size, height: size, fontSize: size * (kind === 'half' ? 0.5 : 0.64), lineHeight: `${size - 2}px` }}
    >
      {text}
    </span>
  )
}
