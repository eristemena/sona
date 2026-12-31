import { Plus, Trash2, X } from 'lucide-react'
import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { readRows, toSavedLines, type LessonLine } from '@sona/domain/content/edited-lines'
import { moveMarks } from '@sona/domain/content/paragraphs'

import { getPartName } from '../../lib/content-library-filters'
import { cn } from '../../lib/utils'
import { Button, type ButtonProps } from '../ui/button'
import { GrowingTextarea } from '../ui/growing-textarea'

/** One line of the list. It can be empty while the learner writes it. Then it does not count yet. */
export interface EditRow {
  key: string
  korean: string
  /** There is a space before it. */
  startsParagraph: boolean
  /** The learner added it as an empty one, and it was never one of the old lines. */
  isAdded?: true
}

let lastKey = 0
const newRow = ({ korean, startsParagraph = false }: LessonLine): EditRow => ({
  key: `row-${++lastKey}`,
  korean,
  startsParagraph,
})
export const toEditRows = (lines: LessonLine[]) => lines.map(newRow)

/** For each row the place of its line in the lesson, or null for an empty one. */
export function findLines(rows: EditRow[]): Array<number | null> {
  let line = 0
  return rows.map((row) => (toSavedLines([row]).length > 0 ? line++ : null))
}

/** The rows whose space is a new one. `newSpaces`: the lines of the lesson with a new space before them. */
export function findSpaceRows(rows: EditRow[], lines: Array<number | null>, newSpaces: Set<number>): Set<number> {
  const spaceRows = new Set<number>()
  let space: number | null = null
  rows.forEach(({ startsParagraph }, index) => {
    // An empty row can stand between the space and its line.
    space ??= startsParagraph ? index : null
    const line = lines[index]!
    if (line !== null) {
      if (space !== null && newSpaces.has(line)) {
        spaceRows.add(space)
      }
      space = null
    }
  })
  return spaceRows
}

const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/

/** What a row becomes when a line break came into it: one Enter, or a pasted text. */
function cutRow(row: EditRow, value: string): EditRow[] {
  const parts = value.split(LINE_BREAK)
  // Enter at the end makes an empty line to write in. In a pasted text, an empty row is a space.
  const lines = parts.length === 2 ? parts.map((korean) => ({ korean })) : readRows(value)
  const [first = { korean: '' }, ...others] = lines
  return [{ ...row, korean: first.korean }, ...others.map((line) => ({ ...newRow(line), isAdded: true as const }))]
}

interface EditListProps {
  rows: EditRow[]
  isSong: boolean
  /** The place of its line in the lesson, for each row. */
  lines: Array<number | null>
  getTag: (row: EditRow, index: number) => 'New' | 'Edited' | null
  /** The rows with a new space before them. */
  hasNewSpace: (index: number) => boolean
  /** The row with the cursor, when the list opens. */
  startKey: string | null
  onChange: (rows: EditRow[]) => void
}

/** All lines, each one in its own field, with buttons for lines and spaces. */
export function EditList({ getTag, hasNewSpace, isSong, lines, onChange, rows, startKey }: EditListProps) {
  /** The line that the learner is in. A new one can come after it. */
  const [currentKey, setCurrentKey] = useState(startKey)
  /** For a screen reader. */
  const [spaceNews, setSpaceNews] = useState<{ text: string; count: number } | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const addSpaceRef = useRef<HTMLButtonElement | null>(null)
  const isSpaceJustRemoved = useRef(false)
  const nextCursor = useRef<{ key: string; column: number } | null>(null)
  const partName = getPartName({ isSong })

  useLayoutEffect(() => {
    const cursor = nextCursor.current
    nextCursor.current = null
    if (cursor) {
      const field = listRef.current?.querySelector<HTMLTextAreaElement>(`[data-key="${cursor.key}"] textarea`)
      field?.focus()
      field?.setSelectionRange(cursor.column, cursor.column)
    }
  }, [rows])

  // The X is gone. The button that brings the space back stands at its place.
  useEffect(() => {
    if (isSpaceJustRemoved.current) {
      isSpaceJustRemoved.current = false
      addSpaceRef.current?.focus()
    }
  }, [rows])

  function changeText(index: number, field: HTMLTextAreaElement, isLetterOpen: boolean) {
    const { selectionStart, value } = field
    const row = rows[index]!
    if (isLetterOpen || !LINE_BREAK.test(value)) {
      onChange(rows.with(index, { ...row, korean: value }))
      return
    }

    const pieces = cutRow(row, value)
    const before = cutRow(row, value.slice(0, selectionStart))
    const place = Math.min(before.length, pieces.length) - 1
    nextCursor.current = { key: pieces[place]!.key, column: before[place]!.korean.length }
    setCurrentKey(pieces[place]!.key)
    onChange([...rows.slice(0, index), ...pieces, ...rows.slice(index + 1)])
  }

  /** The space before a line that goes away stays, before the next line. */
  function deleteRow(index: number) {
    const starts = moveMarks(rows.map(({ startsParagraph }, at) => ({ startsParagraph, isGone: at === index })))
    onChange(rows.map((row, at) => ({ ...row, startsParagraph: starts[at]! })).filter((_, at) => at !== index))
  }

  function addRow(afterIndex: number) {
    const row: EditRow = { ...newRow({ korean: '' }), isAdded: true }
    nextCursor.current = { key: row.key, column: 0 }
    setCurrentKey(row.key)
    onChange(rows.toSpliced(afterIndex + 1, 0, row))
  }

  /** The space after a line is saved at the next line. */
  function setSpaceAfter(index: number, isThere: boolean) {
    const next = rows[index + 1]
    if (!next || next.startsParagraph === isThere) {
      return
    }

    onChange(rows.with(index + 1, { ...next, startsParagraph: isThere }))
    setSpaceNews((news) => ({
      text: isThere ? `Space added after ${partName} ${index + 1}.` : 'Space removed.',
      count: (news?.count ?? 0) + 1,
    }))
    if (!isThere) {
      isSpaceJustRemoved.current = true
      setCurrentKey(rows[index]!.key)
    }
  }

  const addAfterKey = rows.some(({ key }) => key === currentKey) ? currentKey : rows.at(-1)?.key

  return (
    <div
      // The focus moves the "Add" buttons. So a press on a button does not take it: the button would move away before
      // the click. On a phone, the keyboard stays open too.
      onMouseDown={(event) => {
        if ((event.target as HTMLElement).closest('button')) {
          event.preventDefault()
        }
      }}
      ref={listRef}
    >
      <p className="sr-only" role="status">
        {/* The same text a second time is read out only when something in it changed. */}
        {spaceNews ? `${spaceNews.text}${spaceNews.count % 2 ? '' : '\u00a0'}` : null}
      </p>
      {rows.length === 0 || rows[0]?.key === currentKey ? (
        <div className={addRowClassName}>
          <AddButton label={`Add a ${partName} at the start`} isAlone onClick={() => addRow(-1)} text={`Add a ${partName}`} />
        </div>
      ) : null}
      {rows.map((row, index) => (
        <div data-key={row.key} key={row.key} onFocus={() => setCurrentKey(row.key)}>
          <EditBlockRow
            index={index}
            isSong={isSong}
            line={lines[index]!}
            onDelete={() => deleteRow(index)}
            onTextChange={(field, isLetterOpen) => changeText(index, field, isLetterOpen)}
            tag={getTag(row, index)}
            text={row.korean}
          />
          {row.key === addAfterKey ? (
            <div className={addRowClassName}>
              <AddButton
                label={`Add a ${partName} after ${partName} ${index + 1}`}
                onClick={() => addRow(index)}
                text={`Add a ${partName}`}
              />
              {index < rows.length - 1 ? (
                <AddButton
                  // Not `disabled`: then the button loses the focus.
                  aria-disabled={rows[index + 1]!.startsParagraph}
                  label={`Add a space after ${partName} ${index + 1}`}
                  onClick={() => setSpaceAfter(index, true)}
                  ref={addSpaceRef}
                  text="Add a space"
                />
              ) : null}
            </div>
          ) : null}
          {rows[index + 1]?.startsParagraph ? (
            <SpaceRow
              isNew={hasNewSpace(index + 1)}
              label={`Remove the space after ${partName} ${index + 1}`}
              onRemove={() => setSpaceAfter(index, false)}
            />
          ) : null}
        </div>
      ))}
    </div>
  )
}

function EditBlockRow({
  index,
  isSong,
  line,
  onDelete,
  onTextChange,
  tag,
  text,
}: {
  index: number
  isSong: boolean
  line: number | null
  onDelete: () => void
  /** `isLetterOpen`: the learner has not finished the letter yet, so the field must stay as it is. */
  onTextChange: (field: HTMLTextAreaElement, isLetterOpen: boolean) => void
  tag: 'New' | 'Edited' | null
  text: string
}) {
  return (
    <div
      className="grid grid-cols-[34px_minmax(0,1fr)_44px] items-start border-b border-(--gridlo) focus-within:border-(--ink) focus-within:shadow-[0_1px_0_var(--ink)] tablet:min-h-[74px] tablet:grid-cols-[62px_minmax(0,1fr)_74px_44px]"
      data-line={line === null ? undefined : line + 1}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pt-3.5 font-semibold tablet:pt-6',
          tag === 'New' ? 'text-(--red)' : 'text-(--soft)',
        )}
      >
        {index + 1}
      </span>
      <GrowingTextarea
        aria-label={`${isSong ? 'Line' : 'Sentence'} ${index + 1}`}
        className="w-full bg-transparent py-2 font-ko text-[19px] leading-[1.7] outline-none tablet:py-4 tablet:text-[24px]"
        lang="ko"
        onChange={(event) => onTextChange(event.target, (event.nativeEvent as InputEvent).isComposing === true)}
        onCompositionEnd={(event) => {
          if (LINE_BREAK.test(event.currentTarget.value)) {
            onTextChange(event.currentTarget, false)
          }
        }}
        placeholder={isSong ? 'Write a line' : 'Write a Korean sentence'}
        value={text}
      />
      {tag ? (
        <span className="text-[15px] font-medium text-(--red) max-tablet:col-start-2 max-tablet:row-start-2 max-tablet:-mt-1 max-tablet:pb-2 tablet:pt-6 tablet:text-center">
          {tag}
        </span>
      ) : null}
      <button
        aria-label={`Delete ${getPartName({ isSong })} ${index + 1}`}
        className="mt-1 grid size-11 place-items-center rounded-[3px] text-(--soft) hover:bg-(--gridlo) hover:text-(--ink) max-tablet:col-start-3 max-tablet:row-start-1 tablet:col-start-4 tablet:mt-3.5"
        onClick={onDelete}
        type="button"
      >
        <Trash2 aria-hidden="true" className="size-[18px]" />
      </button>
    </div>
  )
}

/** On a phone they start at the edge of the text page, or two of them do not fit at 320 px. */
const addRowClassName = '-ml-2 flex tablet:ml-[54px]'

const AddButton = forwardRef<
  HTMLButtonElement,
  ButtonProps & {
    /** Then its full text fits on a phone too. */
    isAlone?: boolean
    label: string
    text: string
  }
>(({ isAlone = false, label, text, ...props }, ref) => (
  <Button
    {...props}
    aria-label={label}
    className="gap-1.5 whitespace-nowrap font-medium text-(--soft) aria-disabled:opacity-45 tablet:gap-2.5"
    ref={ref}
    variant="plain"
  >
    <Plus aria-hidden="true" className="size-[18px]" />
    <span>
      {text}
      <span className={isAlone ? undefined : 'max-tablet:hidden'}> here</span>
    </span>
  </Button>
))

AddButton.displayName = 'AddButton'

function SpaceRow({ isNew, label, onRemove }: { isNew: boolean; label: string; onRemove: () => void }) {
  return (
    <div
      className="grid h-11 grid-cols-[34px_minmax(0,1fr)_44px] items-center bg-(--desk) text-(--soft) max-tablet:-mx-5 max-tablet:px-5 tablet:grid-cols-[62px_minmax(0,1fr)_74px_44px]"
      data-space=""
    >
      <span className="col-start-2 row-start-1">Space</span>
      {isNew ? (
        <span className="text-[15px] font-medium text-(--red) max-tablet:col-start-2 max-tablet:row-start-1 max-tablet:ml-[52px] tablet:col-start-3 tablet:text-center">
          New
        </span>
      ) : null}
      <button
        aria-label={label}
        className="grid size-11 place-items-center rounded-[3px] text-(--ink) hover:bg-(--gridlo) max-tablet:col-start-3 max-tablet:row-start-1 tablet:col-start-4"
        onClick={onRemove}
        type="button"
      >
        <X aria-hidden="true" className="size-5" />
      </button>
    </div>
  )
}
