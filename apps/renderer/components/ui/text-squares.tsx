import { useMemo, type ClipboardEvent } from 'react'

import { fitSquares, hasKorean, splitRow, type Square } from '../../lib/text-squares'
import { cn } from '../../lib/utils'
import { RedCircle } from './red-circle'

interface TextSquaresProps {
  className?: string
  sentence: string
  /** The free width, from `useFreeWidth`. */
  width: number
  /** It gets a circle with the red pen. */
  word?: string
}

/** A sentence on Korean writing paper. */
export function TextSquares({ className, sentence, width, word }: TextSquaresProps) {
  const { rows, size } = useMemo(() => fitSquares(sentence, width), [sentence, width])

  if (!hasKorean(sentence)) {
    return <p className={cn('font-ko text-[22px] leading-[1.6] tablet:text-[27px]', className)}>{sentence}</p>
  }

  const columns = rows[0]?.length ?? 0
  const wordStart = word ? sentence.indexOf(word) : -1
  const gap = size < 41 ? 8 : 11

  return (
    <p
      className={cn('text-[0px] leading-none', className)}
      lang="ko"
      onCopy={(event) => copySentence(event, sentence)}
      style={{ width: columns * (size - 1) + 1, marginBottom: -gap }}
    >
      <span className="sr-only select-none">{sentence}</span>
      <span aria-hidden="true">
        {rows.map((row, rowIndex) =>
          splitRow(row, wordStart, wordStart === -1 ? -1 : wordStart + word!.length).map(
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
  function renderSquare({ kind, start, text }: Square, key: string | number, marginBottom: number) {
    return (
      <span
        className="-mr-px inline-block whitespace-pre border border-(--grid) text-center align-top font-ko font-bold"
        data-start={start === -1 ? undefined : start}
        key={key}
        style={{
          width: size,
          height: size,
          marginBottom,
          fontSize: size * (kind === 'half' ? 0.5 : 0.66),
          lineHeight: `${size - 2}px`,
        }}
      >
        {text}
      </span>
    )
  }
}

/** A row that is full has no square for the space after it. So the text comes from the sentence itself. */
function copySentence(event: ClipboardEvent<HTMLElement>, sentence: string) {
  const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null
  if (!range || !event.currentTarget.contains(range.commonAncestorContainer)) {
    return
  }

  const chosen = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-start]')].filter((square) =>
    range.intersectsNode(square),
  )
  const first = chosen[0]
  const last = chosen.at(-1)
  if (first && last) {
    event.preventDefault()
    event.clipboardData.setData(
      'text/plain',
      sentence.slice(Number(first.dataset.start), Number(last.dataset.start) + (last.textContent?.length ?? 0)),
    )
  }
}
