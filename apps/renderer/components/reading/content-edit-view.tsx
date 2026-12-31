'use client'

import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'

import {
  countChanges,
  findNewSpaces,
  matchLines,
  readRows,
  toSavedLines,
  writeText,
} from '@sona/domain/content/edited-lines'
import { hasKorean } from '@sona/domain/content/korean-text'
import type { RequiredDifficultyLevel } from '@sona/domain/contracts/content-library'
import type { UpdateContentInput, UpdateContentResult } from '@sona/domain/contracts/content-library'

import {
  getPartCountLabel,
  getSpaceCountLabel,
  type ContentBlockSummary,
  type getLessonSource,
} from '../../lib/content-library-filters'
import { cutLine, describeChanges, describeCut, describeLongLines } from '../../lib/edit-changes'
import { readEditView, saveEditView, type EditView } from '../../lib/edit-view-choice'
import { hasLoginEnded, useUnsavedText } from '../../lib/unsaved-text'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ChoiceButtons, LEVEL_OPTIONS } from '../ui/choice-buttons'
import { ErrorMessage, LoginEndedMessage } from '../ui/error-message'
import { Field, fieldClassName } from '../ui/field'
import { Question } from '../ui/question'
import { EditList, findLines, findSpaceRows, toEditRows, type EditRow } from './edit-list'
import { EditTextField, readTextRows } from './edit-text-field'
import { LessonSource } from './lesson-source'

const VIEW_OPTIONS = [
  { value: 'text', label: 'Text' },
  { value: 'list', label: 'List' },
] as const

/** So many pixels stay free above and below the cursor. */
const ROOM_AT_CURSOR = 8

/** Where the learner is: a line, and a letter in it. */
interface Cursor {
  line: number
  column: number
}

/** What must be the same after a switch. */
interface Arrival {
  /** This line stands so many pixels under the top of the page. */
  view: { line: number; top: number } | null
  /** Null when the cursor was not in the text. Then no field gets the focus, or a phone opens its keyboard. */
  cursor: Cursor | null
}

interface ContentEditViewProps {
  contentItemId: string
  initialTitle: string
  initialDifficulty: RequiredDifficultyLevel
  initialBlocks: ContentBlockSummary[]
  /** A song has lines, and all other lessons have sentences. */
  isSong?: boolean
  source: ReturnType<typeof getLessonSource>
  onSave: (input: UpdateContentInput) => Promise<UpdateContentResult>
  onDiscard: () => void
}

export function ContentEditView({
  contentItemId,
  initialTitle,
  initialDifficulty,
  initialBlocks,
  isSong = false,
  source,
  onSave,
  onDiscard,
}: ContentEditViewProps) {
  const [title, setTitle] = useState(initialTitle)
  const [difficulty, setDifficulty] = useState<RequiredDifficultyLevel>(initialDifficulty)
  const [old] = useState(initialBlocks)
  const [expected] = useState(() => ({
    title: initialTitle,
    difficulty: initialDifficulty,
    sentences: initialBlocks.map((b) => b.korean),
    paragraphStarts: initialBlocks.flatMap(({ id, startsParagraph }) => (startsParagraph ? [id] : [])),
  }))

  const [view, setView] = useState<EditView>(readEditView)
  /** Only the one of the open view counts. A switch makes the other one from it. */
  const [text, setText] = useState(() => writeText(old))
  const [rows, setRows] = useState<EditRow[]>(() => (view === 'list' ? toEditRows(toSavedLines(old)) : []))
  const [startKey, setStartKey] = useState<string | null>(null)

  /** The lines that were cut last, and what "Undo" puts back at their place. */
  const [lastCut, setLastCut] = useState<{ message: string; start: number; before: string; after: string } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reviewCardWarning, setReviewCardWarning] = useState<string | null>(null)
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)

  const pageRef = useRef<HTMLDivElement | null>(null)
  const columnRef = useRef<HTMLDivElement | null>(null)
  const fieldRef = useRef<HTMLTextAreaElement | null>(null)
  const pressedFrom = useRef<Element | null>(null)
  const arrival = useRef<Arrival | null>(null)
  const nextCursor = useRef<number | null>(null)
  const isCursorWanted = useRef(false)

  const lines = useMemo(() => (view === 'text' ? readRows(text) : toSavedLines(rows)), [rows, text, view])
  const found = useMemo(() => matchLines(old, lines), [lines, old])
  const counts = useMemo(() => countChanges(old, lines, found), [found, lines, old])
  const changes = describeChanges(counts, { isSong })
  const [oldText] = useState(() => writeText(old))
  const isTextChanged = useMemo(() => oldText !== writeText(lines), [lines, oldText])
  const textRows = useMemo(() => (view === 'text' ? readTextRows(text) : []), [text, view])
  const isMarked = (number: number) => {
    const line = found[number - 1]
    return !line || line.kind === 'changed'
  }
  const longLines =
    isSong || view === 'list'
      ? []
      : textRows.flatMap((row) => {
          const pieces = row.number !== null && isMarked(row.number) ? cutLine(row.text) : []
          return pieces.length > 1 ? [{ ...row, number: row.number!, pieces, count: pieces.length }] : []
        })

  const lineOfRow = useMemo(() => findLines(rows), [rows])
  const newSpaceRows = useMemo(
    () => (view === 'list' ? findSpaceRows(rows, lineOfRow, new Set(findNewSpaces(old, lines, found))) : new Set()),
    [found, lineOfRow, lines, old, rows, view],
  )

  const isNamedNew = title !== initialTitle || difficulty !== initialDifficulty
  const hasChanges = isNamedNew || isTextChanged
  const isLoginEnded = useUnsavedText(hasChanges)
  const canSave = lines.length > 0 && hasChanges

  /** From 1200 px only the text scrolls, and on a small screen the title too. */
  const findScroller = () =>
    [columnRef.current, pageRef.current].find(
      (element) => element && /auto|scroll/.test(getComputedStyle(element).overflowY),
    ) ?? null
  const findLine = (number: number) => pageRef.current?.querySelector<HTMLElement>(`[data-line="${number}"]`) ?? null

  function findCursor(element: Element | null): Cursor | null {
    if (!(element instanceof HTMLTextAreaElement)) {
      return null
    }
    if (element === fieldRef.current) {
      const before = textRows.findLast(({ start }) => start <= element.selectionStart)!
      const row = before.number === null ? textRows.findLast(({ number, start }) => number !== null && start < before.start) : before
      return row
        ? { line: row.number!, column: Math.min(element.selectionStart - row.start, row.text.length) }
        : { line: 1, column: 0 }
    }
    const index = rows.findIndex(({ key }) => key === element.closest<HTMLElement>('[data-key]')?.dataset.key)
    if (index < 0) {
      return null
    }
    const line = lineOfRow[index]!
    return line === null
      ? { line: Math.max(1, lineOfRow.slice(0, index).filter((place) => place !== null).length), column: Infinity }
      : { line: line + 1, column: element.selectionStart }
  }

  function switchView(next: EditView) {
    if (next === view) {
      return
    }

    const cursor = findCursor(pressedFrom.current ?? document.activeElement)
    const scroller = findScroller()
    let place: Arrival['view'] = null
    if (scroller) {
      const { bottom, top } = scroller.getBoundingClientRect()
      const isInView = (element: HTMLElement | null) => {
        const box = element?.getBoundingClientRect()
        return box !== undefined && box.bottom > top && box.top < bottom
      }
      const ofCursor = cursor ? findLine(cursor.line) : null
      const element = isInView(ofCursor)
        ? ofCursor
        : [...pageRef.current!.querySelectorAll<HTMLElement>('[data-line]')].find((line) => isInView(line))
      if (element) {
        place = { line: Number(element.dataset.line), top: Math.max(0, element.getBoundingClientRect().top - top) }
      }
    }
    arrival.current = { cursor, view: place }
    pressedFrom.current = null

    if (next === 'list') {
      const nextRows = toEditRows(lines)
      setRows(nextRows)
      setStartKey(cursor ? (nextRows[cursor.line - 1]?.key ?? null) : null)
    } else {
      setText(writeText(lines))
      setLastCut(null)
    }
    setView(next)
    saveEditView(next)
  }

  useLayoutEffect(() => {
    if (!arrival.current) {
      return
    }
    const { cursor, view: place } = arrival.current
    arrival.current = null

    const scroller = findScroller()
    const element = place && findLine(place.line)
    if (scroller && element) {
      scroller.scrollTop += element.getBoundingClientRect().top - scroller.getBoundingClientRect().top - place.top
    }
    if (cursor) {
      const line = findLine(cursor.line)
      const row = textRows.find(({ number }) => number === cursor.line)
      const field = view === 'text' ? fieldRef.current : line?.querySelector('textarea')
      const column = (row?.start ?? 0) + Math.min(cursor.column, lines[cursor.line - 1]?.korean.length ?? 0)
      field?.focus({ preventScroll: true })
      field?.setSelectionRange(column, column)
      line?.scrollIntoView?.({ block: 'nearest' })
    }
    // Only a switch brings an arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  function showCursor() {
    const scroller = findScroller()
    const element = document.activeElement
    if (!scroller || !element || !scroller.contains(element)) {
      return
    }
    if (element !== fieldRef.current) {
      element.scrollIntoView({ block: 'nearest' })
      return
    }
    // A text field does not say where its cursor is, but its copy has the same letters at the same place.
    const at = fieldRef.current.selectionEnd
    const index = textRows.findLastIndex(({ start }) => start <= at)
    const row = scroller.querySelectorAll('[data-row]')[index]
    if (!row) {
      return
    }
    const letters = row.querySelector('[data-letters]')?.firstChild
    const range = document.createRange()
    range.selectNodeContents(letters ?? row)
    if (letters) {
      range.setStart(letters, Math.min(at - textRows[index]!.start, letters.textContent!.length))
      range.collapse(true)
    }
    const box = letters ? range.getBoundingClientRect() : row.getBoundingClientRect()
    const { bottom, top } = scroller.getBoundingClientRect()
    scroller.scrollTop += Math.max(0, box.bottom + ROOM_AT_CURSOR - bottom) || Math.min(0, box.top - ROOM_AT_CURSOR - top)
  }

  useLayoutEffect(() => {
    // Only for a browser that cannot write into the field as the learner does.
    if (nextCursor.current !== null) {
      fieldRef.current?.setSelectionRange(nextCursor.current, nextCursor.current)
      nextCursor.current = null
    }
    // The browser shows the cursor after a letter, but not after a text that Sona wrote.
    if (isCursorWanted.current) {
      isCursorWanted.current = false
      showCursor()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  // The keyboard of a phone opens, or a new row comes into the bar. The cursor must not go behind it.
  const showCursorNow = useRef(showCursor)
  useLayoutEffect(() => {
    showCursorNow.current = showCursor
  })
  useEffect(() => {
    const page = pageRef.current
    if (!page || typeof ResizeObserver === 'undefined') {
      return
    }
    let height = page.clientHeight
    const observer = new ResizeObserver(() => {
      if (page.clientHeight < height) {
        showCursorNow.current()
      }
      height = page.clientHeight
    })
    observer.observe(page)
    return () => observer.disconnect()
  }, [])

  function changeText(next: string) {
    setText(next)
    setLastCut(null)
  }

  /** As if the learner had written it, so the keys for undo take it back in one step. */
  function writeIntoField(start: number, end: number, piece: string) {
    const field = fieldRef.current
    if (!field) {
      return
    }
    field.focus({ preventScroll: true })
    field.setSelectionRange(start, end)
    isCursorWanted.current = true
    if (document.execCommand?.('insertText', false, piece) !== true) {
      nextCursor.current = start + piece.length
      changeText(text.slice(0, start) + piece + text.slice(end))
    }
  }

  /** One press, also when the keyboard of a phone is closed. Then it stays closed. */
  function pressInField(event: MouseEvent, start: number, end: number, piece: string) {
    const hadCursor = document.activeElement === fieldRef.current
    writeIntoField(start, end, piece)
    if (!hadCursor && event.detail > 0 && window.matchMedia?.('(pointer: coarse)').matches) {
      fieldRef.current?.blur()
    }
  }

  function cutLines(event: MouseEvent) {
    const start = longLines[0]!.start
    const last = longLines.at(-1)!
    const end = last.start + last.text.length
    let after = ''
    let from = start
    for (const line of longLines) {
      after += text.slice(from, line.start) + line.pieces.join('\n')
      from = line.start + line.text.length
    }
    pressInField(event, start, end, after)
    setLastCut({ message: describeCut(longLines), start, before: text.slice(start, end), after })
  }

  function undoCut(event: MouseEvent) {
    const { after, before, start } = lastCut!
    pressInField(event, start, start + after.length, before)
    setLastCut(null)
  }

  async function handleSave(acknowledgeReviewCardDeletion?: boolean) {
    setIsSaving(true)
    setErrorMessage(null)

    try {
      const result = await onSave({
        contentItemId,
        ...(title !== initialTitle ? { title } : {}),
        ...(difficulty !== initialDifficulty ? { difficulty } : {}),
        blockOps: [],
        lines,
        expected,
        ...(acknowledgeReviewCardDeletion ? { acknowledgeReviewCardDeletion: true } : {}),
      })

      if (result.ok) {
        return
      }

      if (result.reason === 'block-has-review-cards') {
        setReviewCardWarning(result.message)
        return
      }

      // A login that ended has its own message.
      setErrorMessage(hasLoginEnded() ? null : result.message)
    } catch {
      setErrorMessage('Your changes were not saved.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleConfirmReviewCardDeletion() {
    setReviewCardWarning(null)
    await handleSave(true)
  }

  function handleDiscard() {
    if (hasChanges) {
      setShowDiscardConfirm(true)
    } else {
      onDiscard()
    }
  }

  const spaceCount = lines.filter(({ startsParagraph }) => startsParagraph).length
  const countText =
    lines.length > 0
      ? `${getPartCountLabel({ isSong }, lines.length)}${spaceCount > 0 ? `, ${getSpaceCountLabel(spaceCount)}` : ''}.`
      : null

  return (
    <section aria-label="Edit lesson" className="flex h-full flex-col bg-(--paper)">
      <header className="grid h-[60px] shrink-0 grid-cols-[1fr_auto] items-center gap-3 border-b border-(--line) px-2.5 tablet:h-16 tablet:grid-cols-[1fr_auto_1fr] tablet:px-6 desktop:px-8">
        <Button className="justify-self-start font-medium" onClick={handleDiscard} variant="plain">
          <X aria-hidden="true" className="size-5" />
          Stop editing
        </Button>
        <h1 className="hidden font-ko text-[20px] font-bold tablet:block">Edit lesson</h1>
        <div
          className="justify-self-end pr-2.5 tablet:pr-2"
          onKeyDown={() => (pressedFrom.current = null)}
          // The cursor stays in the text until the switch takes it along.
          onMouseDown={(event) => {
            event.preventDefault()
            pressedFrom.current = document.activeElement
          }}
        >
          <ChoiceButtons
            className="max-[359px]:flex-nowrap *:min-w-[66px] *:px-4 tablet:*:px-4"
            label="Edit as"
            onChange={switchView}
            options={VIEW_OPTIONS}
            value={view}
          />
        </div>
      </header>

      {/* On a computer the text scrolls, and the rest stays. On a small screen only the buttons stay. */}
      <div className="mx-auto flex w-full max-w-[1440px] min-h-0 flex-1 flex-col desktop:grid desktop:grid-cols-[minmax(0,930px)_minmax(360px,1fr)] desktop:grid-rows-[auto_minmax(0,1fr)]">
        <div className="min-h-0 flex-1 scroll-pb-2 overflow-y-auto desktop:contents" ref={pageRef}>
          <div className="space-y-5 px-5 pt-5 tablet:px-8 desktop:col-start-2 desktop:row-start-1 desktop:border-l desktop:border-(--line) desktop:pt-[38px] min-[1440px]:pl-12 min-[1440px]:pr-10">
            <Field label="Title">
              <input
                className={cn(fieldClassName, 'font-ko text-[20px] font-bold desktop:text-[24px]')}
                lang={hasKorean(title) ? 'ko' : undefined}
                onChange={(e) => setTitle(e.target.value)}
                type="text"
                value={title}
              />
            </Field>
            <LessonSource source={source} />
            <div>
              <p className="mb-2 font-semibold">Level</p>
              <ChoiceButtons
                className="max-tablet:*:flex-1 tablet:*:w-[110px]"
                label="Level"
                onChange={setDifficulty}
                options={LEVEL_OPTIONS}
                value={difficulty}
              />
            </div>
          </div>

          <div
            className="px-5 pb-10 pt-5 tablet:px-8 desktop:col-start-1 desktop:row-span-2 desktop:row-start-1 desktop:min-h-0 desktop:scroll-pb-4 desktop:overflow-y-auto desktop:pl-10 desktop:pr-9"
            ref={columnRef}
          >
            {view === 'text' || countText ? (
              <p className="mb-3.5 text-(--soft)" data-part="count">
                {countText ? <span className="text-(--ink)">{countText}</span> : null}
                {view === 'text'
                  ? ` ${isSong ? 'Each line stays one line.' : 'Each line is one sentence.'} An empty line makes a space.`
                  : null}
              </p>
            ) : null}
            {view === 'text' ? (
              <EditTextField
                isMarked={isMarked}
                onChange={changeText}
                onPasteText={(piece) =>
                  writeIntoField(fieldRef.current!.selectionStart, fieldRef.current!.selectionEnd, piece)
                }
                ref={fieldRef}
                rows={textRows}
                text={text}
              />
            ) : (
              <EditList
                getTag={(row, index) => {
                  const line = lineOfRow[index]!
                  if (line === null) {
                    return row.isAdded ? 'New' : null
                  }
                  return !found[line] ? 'New' : found[line].kind === 'changed' ? 'Edited' : null
                }}
                hasNewSpace={(index) => newSpaceRows.has(index)}
                isSong={isSong}
                lines={lineOfRow}
                onChange={setRows}
                rows={rows}
                startKey={startKey}
              />
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-(--line) bg-(--paper) px-5 pb-[max(16px,var(--edge-bottom))] pt-3 tablet:px-8 tablet:pt-4 keyboard:pb-2 keyboard:pt-2 desktop:col-start-2 desktop:row-start-2 desktop:min-h-0 desktop:overflow-y-auto desktop:border-l desktop:border-t-0 desktop:pb-10 desktop:pt-8 min-[1440px]:pl-12 min-[1440px]:pr-10">
          <div className="desktop:border-t desktop:border-(--gridlo) desktop:pt-7">
            {lastCut ? (
              <div className={cutRowClassName} data-part="cut">
                <p>{lastCut.message}</p>
                <Button className="px-1 keyboard:min-h-10" onClick={undoCut} onMouseDown={keepCursor} variant="plain">
                  Undo
                </Button>
              </div>
            ) : longLines.length > 0 ? (
              <div className={cn(cutRowClassName, 'desktop:block')} data-part="cut">
                <p>{describeLongLines(longLines)}</p>
                <Button
                  className="px-3 max-tablet:text-[15px] desktop:mt-[15px] desktop:min-h-12 desktop:px-5 keyboard:min-h-10"
                  onClick={cutLines}
                  onMouseDown={keepCursor}
                >
                  Cut into sentences
                </Button>
              </div>
            ) : null}
            {/* A screen reader hears that the text is another one now. */}
            <p className="sr-only" role="status">
              {lastCut?.message}
            </p>
            <div className="keyboard:flex keyboard:flex-wrap keyboard:items-center keyboard:justify-end keyboard:gap-x-3 keyboard:gap-y-2">
              {isLoginEnded ? (
                <LoginEndedMessage className={errorClassName} />
              ) : errorMessage ? (
                <ErrorMessage className={errorClassName}>{errorMessage}</ErrorMessage>
              ) : (
                <p
                  className={cn(
                    'mb-4 text-[17px] keyboard:mb-0 keyboard:min-w-0 keyboard:flex-1 keyboard:text-[14px] keyboard:leading-[18px]',
                    changes.isSoft && 'text-(--soft)',
                  )}
                  data-part="changes"
                >
                  {changes.text}
                  {changes.rest ? <span className="keyboard:hidden"> {changes.rest}</span> : null}
                </p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                <Button
                  className="max-tablet:flex-1 keyboard:min-h-12 keyboard:px-4 keyboard:text-[16px]"
                  disabled={!canSave}
                  onClick={() => void handleSave()}
                  variant="primary"
                  working={isSaving && 'Saving...'}
                >
                  Save changes
                </Button>
                {/* "Stop editing" does the same, and a low window has no room. */}
                <Button className="min-h-[54px] px-4 keyboard:hidden" onClick={handleDiscard} variant="plain">
                  Discard
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Question
        noLabel="Go back"
        onNo={() => setReviewCardWarning(null)}
        onYes={() => void handleConfirmReviewCardDeletion()}
        open={reviewCardWarning !== null}
        title="Save the changes?"
        yesLabel="Save anyway"
      >
        {reviewCardWarning}
      </Question>

      <Question
        noLabel="Keep editing"
        onNo={() => setShowDiscardConfirm(false)}
        onYes={onDiscard}
        open={showDiscardConfirm}
        title="Leave without saving?"
        yesLabel="Discard changes"
      >
        Your changes will be lost.
      </Question>
    </section>
  )
}

const cutRowClassName =
  'mb-2.5 mt-1 flex items-center justify-between gap-3 tablet:mb-4 tablet:mt-0 tablet:justify-start tablet:gap-4 desktop:mb-[22px] keyboard:mb-2 keyboard:mt-0.5 keyboard:text-[15px] keyboard:leading-5'
const errorClassName = 'mb-4 keyboard:mb-0 keyboard:basis-full'

/** The cursor stays in the text, and the keyboard of a phone stays open. */
const keepCursor = (event: MouseEvent) => event.preventDefault()
