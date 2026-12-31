import { memo, type Ref } from 'react'

import { cleanLine, isEmptyLine } from '@sona/domain/content/song-lines'

import { cn } from '../../lib/utils'

/** One row of the text field, up to the next Enter. */
export interface TextRow {
  text: string
  /** Where it starts in the text. */
  start: number
  /** The number of its line, or null for an empty row. */
  number: number | null
}

export function readTextRows(text: string): TextRow[] {
  let start = 0
  let number = 0
  return text.split(/[\n\u2028\u2029]/).map((row) => {
    const isEmpty = isEmptyLine(cleanLine(row))
    const textRow = { text: row, start, number: isEmpty ? null : ++number }
    start += row.length + 1
    return textRow
  })
}

interface EditTextFieldProps {
  rows: TextRow[]
  text: string
  /** A new or changed line, by its number. */
  isMarked: (number: number) => boolean
  onChange: (text: string) => void
  onPasteText: (text: string) => void
  ref: Ref<HTMLTextAreaElement>
}

const roomClassName = 'pl-[34px] tablet:pl-[62px]'
/** The field and its copy break a long line at the same letter only when all of this is equal. */
const lettersClassName = 'whitespace-pre-wrap break-keep [overflow-wrap:anywhere]'

/**
 * A normal text field, and a copy of its text behind it. The copy draws the numbers, the lines and the red marks, and it
 * gives the field its height. Nothing here writes into the field while the learner types.
 */
export function EditTextField({ isMarked, onChange, onPasteText, ref, rows, text }: EditTextFieldProps) {
  const isEmpty = text === ''

  return (
    <div className="relative border-b-2 border-(--ink) font-ko text-[20px] leading-[35px] focus-within:shadow-[0_1px_0_var(--ink)] tablet:text-[22px] tablet:leading-[38.5px]">
      <div aria-hidden="true" lang="ko">
        {rows.map((row, index) => (
          <CopyRow
            isEmptyField={isEmpty}
            isLast={index === rows.length - 1}
            isMarked={row.number !== null && isMarked(row.number)}
            key={index}
            number={row.number}
            text={row.text}
          />
        ))}
      </div>
      <textarea
        aria-label="Text of the lesson"
        className={cn(
          'absolute inset-0 block size-full resize-none overflow-hidden rounded-none bg-transparent outline-none',
          lettersClassName,
          roomClassName,
        )}
        lang="ko"
        onChange={(event) => onChange(event.target.value)}
        onPaste={(event) => {
          // Some programs copy a line break as another sign, and the field shows it as none.
          const pasted = event.clipboardData.getData('text/plain')
          if (/[\u2028\u2029]/.test(pasted)) {
            event.preventDefault()
            onPasteText(pasted.replace(/[\u2028\u2029]/g, '\n'))
          }
        }}
        placeholder="Write or paste the text"
        ref={ref}
        value={text}
      />
    </div>
  )
}

const CopyRow = memo(function CopyRow({
  isEmptyField,
  isLast,
  isMarked,
  number,
  text,
}: {
  isEmptyField: boolean
  isLast: boolean
  isMarked: boolean
  number: number | null
  text: string
}) {
  return (
    <div
      className={cn(
        'relative min-h-[35px] tablet:min-h-[38.5px]',
        lettersClassName,
        roomClassName,
        number === null && !isEmptyField && 'bg-(--desk)',
        number !== null &&
          !isLast &&
          'after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-(--gridlo) after:content-[""]',
      )}
      data-line={number ?? undefined}
      data-row={isMarked ? 'marked' : ''}
    >
      {isMarked ? (
        <span className="absolute inset-y-1.5 -left-[11px] w-[3px] bg-(--red) tablet:inset-y-[7px] tablet:-left-3.5" />
      ) : null}
      {number !== null ? (
        <span
          className={cn(
            'absolute left-0 top-0 font-sans text-[16px] font-semibold',
            isMarked ? 'text-(--red)' : 'text-(--soft)',
            number > 999 && 'max-tablet:text-[13px] max-tablet:tracking-[-0.03em]',
          )}
          data-number=""
        >
          {number}
        </span>
      ) : null}
      <span className="invisible" data-letters="">
        {text}
      </span>
    </div>
  )
})
