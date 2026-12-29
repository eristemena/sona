import type { ReactNode } from 'react'

import type { BuildLine, LineWord } from '@sona/domain/content/build-line'

import type { Words } from '../../lib/build-words'
import { copySentences } from '../../lib/copy-sentences'
import { layOutSquares, splitRow, squaresIn, toSquares, type Square } from '../../lib/text-squares'
import { cn } from '../../lib/utils'
import { Caret, EmptySquares, Frame, LetterSquare, paperWidth, TouchArea, type Paper } from '../ui/paper-parts'

/** A free place looks the same for each word. */
const FREE_SQUARES = 2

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
    const length = part.kind === 'word' ? squaresIn(part.squares) : FREE_SQUARES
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
      <TouchArea size={size} />
    </button>
  )
}
