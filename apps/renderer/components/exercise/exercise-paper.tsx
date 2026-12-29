import type { ReactNode } from 'react'

import type { ExercisePiece } from '@sona/domain/content/exercise'

import type { Pieces } from '../../lib/exercise-pieces'
import { breakRows, cutForm, type PlacedPart } from '../../lib/paper-rows'
import { toSquares, type Square } from '../../lib/text-squares'
import { cn } from '../../lib/utils'
import { Caret, EmptySquares, Frame, LetterSquare, paperWidth, TouchArea, type Paper } from '../ui/paper-parts'

export const PAPER_ROWS = 'mt-2 grid shrink-0 gap-y-2 low:gap-y-1 tablet:mt-0 tablet:gap-y-2.5 desktop:gap-y-3.5'

type Part =
  | { kind: 'piece'; index: number; piece: ExercisePiece }
  | { kind: 'verb'; index: number; count: number; text: string }

/** A space inside the verb is an empty square. */
export const squaresOf = (text: string, start = 0): Square[] =>
  toSquares(text, start).map((square) => (square.text === ' ' ? { ...square, kind: 'space' } : square))

interface ExercisePaperProps {
  basicForm: string
  form: string | null
  onMoveTo: (at: number) => void
  onTakeBack: (number: number) => void
  onTakeBackForm: () => void
  paper: Paper
  pieces: Pieces
}

/** The placed pieces, the red line where the next one comes, and the verb, which always stands last. */
export function ExercisePaper({ basicForm, form, onMoveTo, onTakeBack, onTakeBackForm, paper, pieces }: ExercisePaperProps) {
  const { columns, size } = paper
  const { at, line, tray } = pieces
  const verb = cutForm(form ?? basicForm, columns)
  const parts = [
    ...line.map((number, index) => {
      const piece = tray[number]!
      return {
        part: { kind: 'piece', index, piece } as Part,
        length: squaresOf(piece.text).length,
        isAttached: piece.kind === 'particle' && index > 0,
      }
    }),
    ...verb.map((text, index) => ({
      part: { kind: 'verb', index, count: verb.length, text } as Part,
      length: squaresOf(text).length,
      isAttached: false,
    })),
  ]
  // The red line at the start has its own square.
  const rows = breakRows(parts, columns, at === 0 ? 1 : 0)
  const isAttachedAfter = (index: number) => tray[line[index + 1] ?? -1]?.kind === 'particle'

  return (
    <div aria-label="Your line" className={cn(PAPER_ROWS, 'low:mt-2.5')} role="group" style={{ width: paperWidth(paper) }}>
      {Array.from({ length: Math.max(rows.length, paper.rows) }, (_, index) => (
        <span className="relative flex" key={index} style={{ height: size }}>
          {renderRow(rows[index] ?? [], index)}
        </span>
      ))}
    </div>
  )

  function renderRow(row: PlacedPart<Part>[], rowIndex: number): ReactNode {
    const nodes: ReactNode[] = []
    let used = 0
    const fill = (end: number) => {
      nodes.push(<EmptySquares count={end - used} key={`empty ${used}`} size={size} />)
      used = end
    }
    if (rowIndex === 0 && at === 0) {
      nodes.push(<Caret key="red line" left={9} />)
    }

    for (const { at: start, length, part } of row) {
      if (start > used) {
        fill(start)
      }
      used = start + length
      if (part.kind === 'verb') {
        nodes.push(<VerbOnPaper {...part} form={form} key="verb" onTakeBack={onTakeBackForm} size={size} />)
        continue
      }

      const { index } = part
      nodes.push(<PieceOnPaper {...part} key={line[index]} number={line[index]!} onTakeBack={onTakeBack} size={size} />)
      const hasSpace = !isAttachedAfter(index) && used < columns
      const end = used * (size - 1)
      if (hasSpace) {
        nodes.push(
          <Gap after={wordBefore(index)} isHere={at === index + 1} key={`gap ${index}`} onPress={() => onMoveTo(index + 1)} size={size} to={index + 1} />,
        )
        used += 1
      }
      if (at === index + 1) {
        nodes.push(<Caret key="red line" left={hasSpace ? end + 9 : used === columns ? end - 7 : end - 1} />)
      }
    }
    fill(columns)
    return nodes
  }

  /** The word of a piece with its particles until there. */
  function wordBefore(index: number): string {
    const start = line.slice(0, index + 1).findLastIndex((number) => tray[number]!.kind === 'word')
    return line.slice(Math.max(start, 0), index + 1).map((number) => tray[number]!.text).join('')
  }
}

function PieceOnPaper({
  index,
  number,
  onTakeBack,
  piece: { kind, text },
  size,
}: {
  index: number
  number: number
  onTakeBack: (number: number) => void
  piece: ExercisePiece
  size: number
}) {
  const isParticle = kind === 'particle'
  return (
    <button
      className="relative flex rounded-[3px] hover:bg-(--gridlo)"
      data-number={number}
      data-place={text}
      onClick={() => onTakeBack(number)}
      type="button"
    >
      <span className="sr-only">
        {isParticle ? 'particle ' : null}
        <span lang="ko">{text}</span>, place {index + 1}
      </span>
      {squaresOf(text).map((square, one) => (
        <LetterSquare key={one} size={size} square={square} {...(isParticle && { className: 'bg-(--gridlo)' })} />
      ))}
      <Frame />
      <TouchArea size={size} />
    </button>
  )
}

/** First the basic form in a dashed frame, then the chosen form. It is open where it is cut. */
function VerbOnPaper({
  count,
  form,
  index,
  onTakeBack,
  size,
  text,
}: {
  count: number
  form: string | null
  index: number
  onTakeBack: () => void
  size: number
  text: string
}) {
  const squares = squaresOf(text).map((square, one) => (
    <LetterSquare
      key={one}
      size={size}
      square={square}
      {...(form === null && { className: 'border-(--gridlo) font-normal text-(--soft)' })}
    />
  ))
  const frame = <Frame className={cn(form === null && 'border-dashed', index > 0 && 'border-l-0', index < count - 1 && 'border-r-0')} />
  if (form === null) {
    return (
      <span className="relative flex" data-verb={text}>
        {index === 0 ? <span className="sr-only">the verb, without a form</span> : null}
        {squares}
        {frame}
      </span>
    )
  }

  const isFirst = index === 0
  return (
    <button
      aria-hidden={isFirst ? undefined : true}
      className="relative flex rounded-[3px] hover:bg-(--gridlo)"
      data-verb={form}
      onClick={onTakeBack}
      tabIndex={isFirst ? undefined : -1}
      type="button"
    >
      {isFirst ? (
        <span className="sr-only">
          <span lang="ko">{form}</span>, the verb
        </span>
      ) : null}
      {squares}
      {frame}
      <TouchArea size={size} />
    </button>
  )
}

/** The empty square after a word. A tap brings the red line there. */
function Gap({ after, isHere, onPress, size, to }: { after: string; isHere: boolean; onPress: () => void; size: number; to: number }) {
  return (
    <button
      aria-pressed={isHere}
      className="relative -mr-px shrink-0 border border-(--gridlo)"
      data-gap={to}
      onClick={onPress}
      style={{ width: size, height: size }}
      type="button"
    >
      <span className="sr-only">
        Put the next piece after <span lang="ko">{after}</span>
      </span>
      {/* It starts inside the border. */}
      <TouchArea size={size - 2} />
    </button>
  )
}
