import { useMemo } from 'react'

import { hasKorean } from '@sona/domain/content/korean-text'
import type { WordPlace } from '@sona/domain/content/word-place'

import { copySentences } from '../../lib/copy-sentences'
import { fitSquares, splitRow, squaresIn, squareStyle, type Square } from '../../lib/text-squares'
import { cn } from '../../lib/utils'
import { RedCircle } from './red-circle'

interface TextSquaresProps {
  className?: string
  sentence: string
  /** The free width, from `useFreeWidth`. */
  width: number
  /** This word gets a circle with the red pen. */
  mark?: WordPlace | null
}

/** A sentence on Korean writing paper. */
export function TextSquares({ className, mark, sentence, width }: TextSquaresProps) {
  const { rows, size } = useMemo(() => fitSquares(sentence, width), [sentence, width])

  if (!hasKorean(sentence)) {
    return <p className={cn('font-ko text-[22px] leading-[1.6] tablet:text-[27px]', className)}>{sentence}</p>
  }

  const columns = squaresIn(rows[0] ?? [])
  const gap = size < 41 ? 8 : 11

  return (
    <p
      className={cn('text-[0px] leading-none', className)}
      lang="ko"
      data-sentence={sentence}
      onCopy={copySentences}
      style={{ width: columns * (size - 1) + 1, marginBottom: -gap }}
    >
      <span className="sr-only select-none">{sentence}</span>
      <span aria-hidden="true">
        {rows.map((row, rowIndex) =>
          splitRow(row, mark?.start ?? -1, mark?.end ?? -1).map(
            ({ isMarked, squares }, partIndex) =>
              isMarked ? (
                <span
                  className="relative inline-block whitespace-nowrap align-top"
                  key={`${rowIndex}-${partIndex}`}
                  style={{ marginBottom: gap }}
                >
                  {squares.map((square, index) => renderSquare(square, index, 0))}
                  <RedCircle className="-inset-y-2 left-[-9px] h-[calc(100%+16px)] w-[calc(100%+19px)]" />
                </span>
              ) : (
                squares.map((square, index) => renderSquare(square, `${rowIndex}-${partIndex}-${index}`, gap))
              ),
          ),
        )}
      </span>
    </p>
  )

  // They stand in one line of text, so a copy has no new lines and no lost spaces.
  function renderSquare(square: Square, key: string | number, marginBottom: number) {
    const { start, text } = square
    return (
      <span
        className="-mr-px inline-block whitespace-pre border border-(--grid) text-center align-top font-ko font-bold"
        data-start={start === -1 ? undefined : start}
        key={key}
        style={{ ...squareStyle(square, size), marginBottom }}
      >
        {text}
      </span>
    )
  }
}
