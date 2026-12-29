import type { LineWord } from '@sona/domain/content/build-line'
import type { MarkedLine } from '@sona/domain/content/exercise'

import { copySentences } from '../../lib/copy-sentences'
import { breakRows, cutForm, type RowPart } from '../../lib/paper-rows'
import type { Square } from '../../lib/text-squares'
import { cn } from '../../lib/utils'
import { EmptySquares, LetterSquare, paperWidth, type Paper } from '../ui/paper-parts'
import { squaresOf } from './exercise-paper'

/** A line without frames and tints. A black line stands under each part that differs from the other line. */
export function WrittenLine({
  className,
  line: { formAt, marks, text },
  name,
  paper,
  spoken = null,
}: {
  className: string
  line: MarkedLine
  name: 'yours' | 'lesson'
  paper: Paper
  /** The word that the voice says now. */
  spoken?: LineWord | null
}) {
  const { columns, size } = paper
  const rows = breakRows(partsOf(text, formAt, columns), columns)
  const isIn = ({ start }: Square, ranges: Array<{ start: number; end: number }>) =>
    ranges.some((range) => start >= range.start && start < range.end)

  return (
    <p className={className} data-line={name} data-sentence={text} lang="ko" onCopy={copySentences} style={{ width: paperWidth(paper) }}>
      <span className="sr-only select-none">{text}</span>
      {marks.length > 0 ? (
        <span className="sr-only select-none" lang="en">
          Underlined: <span lang="ko">{marks.map(({ end, start }) => text.slice(start, end)).join(', ')}</span>
        </span>
      ) : null}
      <span aria-hidden="true" className="contents">
        {Array.from({ length: Math.max(rows.length, paper.rows) }, (_, index) => {
          const row = rows[index] ?? []
          const last = row.at(-1)
          return (
            <span className="relative flex" key={index} style={{ height: size }}>
              {row.map(({ at, part }, partIndex) => (
                <span className="contents" key={at}>
                  <EmptySquares count={at - endOf(row[partIndex - 1])} size={size} />
                  {part.map((square) => {
                    const isMarked = isIn(square, marks)
                    return (
                      <span className={cn('relative flex', isMarked && UNDERLINE)} data-mark={isMarked || undefined} key={square.start}>
                        <LetterSquare isSpoken={spoken !== null && isIn(square, [spoken])} size={size} square={square} />
                      </span>
                    )
                  })}
                </span>
              ))}
              <EmptySquares count={columns - endOf(last)} size={size} />
            </span>
          )
        })}
      </span>
    </p>
  )
}

const UNDERLINE = "after:absolute after:inset-x-0 after:-bottom-[5px] after:z-10 after:h-1 after:bg-(--ink) after:content-['']"

const endOf = (part: { at: number; length: number } | undefined) => (part ? part.at + part.length : 0)

/** The words, and the verb as one part. */
function partsOf(text: string, formAt: number, columns: number): RowPart<Square[]>[] {
  const words = [...text.slice(0, formAt).matchAll(/\S+/g)].map(({ 0: word, index }) => ({ text: word, start: index }))
  let start = formAt
  const verb = cutForm(text.slice(formAt).trimEnd(), columns).map((part) => {
    const at = text.indexOf(part, start)
    start = at + part.length
    return { text: part, start: at }
  })
  return [...words, ...verb].flatMap((one) => {
    const squares = squaresOf(one.text, one.start)
    // Only a word that is longer than a row breaks inside.
    return Array.from({ length: Math.ceil(squares.length / columns) }, (_, index) => {
      const part = squares.slice(index * columns, (index + 1) * columns)
      return { part, length: part.length, isAttached: index > 0 }
    })
  })
}
