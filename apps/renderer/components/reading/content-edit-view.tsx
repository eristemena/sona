'use client'

import { Plus, Trash2, X } from 'lucide-react'
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { hasKorean } from '@sona/domain/content/korean-text'
import { moveMarks } from '@sona/domain/content/paragraphs'
import type { RequiredDifficultyLevel } from '@sona/domain/contracts/content-library'
import type { UpdateContentInput, UpdateContentResult } from '@sona/domain/contracts/content-library'

import { getPartCountLabel, getPartName, getSpaceCountLabel, type ContentBlockSummary, type getLessonSource } from '../../lib/content-library-filters'
import { hasLoginEnded, useUnsavedText } from '../../lib/unsaved-text'
import { cn } from '../../lib/utils'
import { Button, type ButtonProps } from '../ui/button'
import { ChoiceButtons, LEVEL_OPTIONS } from '../ui/choice-buttons'
import { asksForReload, ErrorMessage, LoginEndedMessage } from '../ui/error-message'
import { Field, fieldClassName } from '../ui/field'
import { GrowingTextarea } from '../ui/growing-textarea'
import { Question } from '../ui/question'
import { LessonSource } from './lesson-source'

interface EditBlock {
  tempId: string
  blockId: string | null
  korean: string
  originalKorean: string
  isNew: boolean
  sentenceOrdinal: number
  /** There is a space before it. */
  startsParagraph: boolean
  /** The same, if the learner had not touched any space. So the two show what the learner added and removed. */
  startedParagraph: boolean
}

const isSpaceAdded = (block: EditBlock) => block.startsParagraph && !block.startedParagraph
const isSpaceRemoved = (block: EditBlock) => !block.startsParagraph && block.startedParagraph

/** The space before a line that goes away stays, before the next line. */
function withoutBlock(blocks: EditBlock[], tempId: string): EditBlock[] {
  const move = (mark: 'startsParagraph' | 'startedParagraph') =>
    moveMarks(blocks.map((block) => ({ startsParagraph: block[mark], isGone: block.tempId === tempId })))
  const starts = move('startsParagraph')
  const started = move('startedParagraph')

  return blocks
    .map((block, index) => ({ ...block, startsParagraph: starts[index]!, startedParagraph: started[index]! }))
    .filter((block) => block.tempId !== tempId)
}

/** The ids of the saved lines that start a paragraph. */
const getParagraphStarts = (blocks: Array<{ id: string | null; startsParagraph?: boolean }>) =>
  blocks.flatMap(({ id, startsParagraph }) => (id && startsParagraph ? [id] : []))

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
  const [blocks, setBlocks] = useState<EditBlock[]>(() =>
    initialBlocks.map((b) => ({
      tempId: b.id,
      blockId: b.id,
      korean: b.korean,
      originalKorean: b.korean,
      isNew: false,
      sentenceOrdinal: b.sentenceOrdinal,
      startsParagraph: b.startsParagraph === true,
      startedParagraph: b.startsParagraph === true,
    })),
  )
  const [expected] = useState(() => ({
    title: initialTitle,
    difficulty: initialDifficulty,
    sentences: initialBlocks.map((b) => b.korean),
    paragraphStarts: getParagraphStarts(initialBlocks),
  }))
  const [deletedBlockIds, setDeletedBlockIds] = useState<string[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reviewCardWarning, setReviewCardWarning] = useState<string | null>(null)
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)
  /** The sentence that the learner is in. A new one can come after it. */
  const [currentId, setCurrentId] = useState<string | null>(null)
  const nextTempIdRef = useRef(1)
  /** For a screen reader. */
  const [spaceNews, setSpaceNews] = useState<{ text: string; count: number } | null>(null)
  const addSpaceRef = useRef<HTMLButtonElement | null>(null)
  const isSpaceJustRemoved = useRef(false)

  // The X is gone. The button that brings the space back stands at its place.
  useEffect(() => {
    if (isSpaceJustRemoved.current) {
      isSpaceJustRemoved.current = false
      addSpaceRef.current?.focus()
    }
  }, [blocks])

  const hasChanges = useMemo(() => {
    if (title !== initialTitle) return true
    if (difficulty !== initialDifficulty) return true
    if (deletedBlockIds.length > 0) return true
    if (blocks.some((b) => b.isNew)) return true
    if (blocks.some(isEdited)) return true
    if (blocks.some((b) => isSpaceAdded(b) || isSpaceRemoved(b))) return true
    return false
  }, [title, initialTitle, difficulty, initialDifficulty, deletedBlockIds, blocks])

  const isLoginEnded = useUnsavedText(hasChanges)
  const canSave = blocks.length > 0 && hasChanges

  function handleBlockTextChange(tempId: string, value: string) {
    setBlocks((prev) =>
      prev.map((b) => (b.tempId === tempId ? { ...b, korean: value } : b)),
    )
  }

  function handleDeleteBlock(tempId: string) {
    setBlocks((prev) => {
      const block = prev.find((b) => b.tempId === tempId)
      if (!block) return prev

      if (!block.isNew && block.blockId) {
        setDeletedBlockIds((ids) => [...ids, block.blockId!])
      }

      return withoutBlock(prev, tempId)
    })
  }

  function handleAddBlock(afterIndex: number) {
    const newTempId = `new-${nextTempIdRef.current++}`
    const newBlock: EditBlock = {
      tempId: newTempId,
      blockId: null,
      korean: '',
      originalKorean: '',
      isNew: true,
      sentenceOrdinal: 0,
      startsParagraph: false,
      startedParagraph: false,
    }

    setBlocks((prev) => {
      const next = [...prev]
      next.splice(afterIndex + 1, 0, newBlock)
      return next
    })
    setCurrentId(newTempId)
  }

  /** The space after a line is saved at the next line. */
  function setSpaceAfter(index: number, isThere: boolean) {
    const next = blocks[index + 1]
    if (!next || next.startsParagraph === isThere) {
      return
    }

    setBlocks((prev) => prev.map((b) => (b.tempId === next.tempId ? { ...b, startsParagraph: isThere } : b)))
    setSpaceNews((news) => ({
      text: isThere ? `Space added after ${partName} ${index + 1}.` : 'Space removed.',
      count: (news?.count ?? 0) + 1,
    }))
    if (!isThere) {
      isSpaceJustRemoved.current = true
      setCurrentId(blocks[index]!.tempId)
    }
  }

  function buildUpdateInput(acknowledgeReviewCardDeletion?: boolean): UpdateContentInput {
    const blockOps: UpdateContentInput['blockOps'] = []

    for (const id of deletedBlockIds) {
      blockOps.push({ op: 'delete', blockId: id })
    }

    for (const block of blocks) {
      if (isEdited(block) && block.blockId) {
        blockOps.push({ op: 'edit', blockId: block.blockId, korean: block.korean })
      }
    }

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i]!
      if (!block.isNew) continue

      let insertAfterOrdinal = 0
      for (let j = i - 1; j >= 0; j--) {
        const prev = blocks[j]!
        if (!prev.isNew && prev.blockId) {
          insertAfterOrdinal = prev.sentenceOrdinal
          break
        }
      }

      blockOps.push({
        op: 'add',
        korean: block.korean,
        insertAfterOrdinal,
        ...(block.startsParagraph ? { startsParagraph: true } : {}),
      })
    }

    return {
      contentItemId,
      ...(title !== initialTitle ? { title } : {}),
      ...(difficulty !== initialDifficulty ? { difficulty } : {}),
      blockOps,
      paragraphStarts: getParagraphStarts(
        blocks.map(({ blockId, startsParagraph }) => ({ id: blockId, startsParagraph })),
      ),
      expected,
      ...(acknowledgeReviewCardDeletion ? { acknowledgeReviewCardDeletion: true } : {}),
    }
  }

  async function handleSave(acknowledgeReviewCardDeletion?: boolean) {
    setIsSaving(true)
    setErrorMessage(null)

    try {
      const input = buildUpdateInput(acknowledgeReviewCardDeletion)
      const result = await onSave(input)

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

  // React gives the field again at each change on the page. It takes the focus only the first time.
  const focusedFields = useRef(new WeakSet<HTMLTextAreaElement>())
  const focusNewBlock = useCallback((el: HTMLTextAreaElement | null) => {
    if (el && !focusedFields.current.has(el)) {
      focusedFields.current.add(el)
      el.focus()
    }
  }, [])

  const lastId = blocks[blocks.length - 1]?.tempId
  const addAfterId = blocks.some((block) => block.tempId === currentId) ? currentId : lastId
  const partName = getPartName({ isSong })
  const changes = describeChanges({
    isSong,
    changed: blocks.filter(isEdited).length,
    added: blocks.filter(({ isNew }) => isNew).length,
    deleted: deletedBlockIds.length,
    spacesAdded: blocks.filter(isSpaceAdded).length,
    spacesRemoved: blocks.filter(isSpaceRemoved).length,
  })

  return (
    <section aria-label="Edit lesson" className="flex h-full flex-col bg-(--paper)">
      <header className="grid h-[60px] shrink-0 grid-cols-[1fr_auto] items-center gap-3 border-b border-(--line) px-2.5 tablet:h-16 tablet:grid-cols-[1fr_auto_1fr] tablet:px-6 desktop:px-8">
        <Button className="justify-self-start font-medium" onClick={handleDiscard} variant="plain">
          <X aria-hidden="true" className="size-5" />
          Stop editing
        </Button>
        <h1 className="hidden font-ko text-[20px] font-bold tablet:block">Edit lesson</h1>
        <p className="justify-self-end px-2 text-(--soft)">
          {getPartCountLabel({ isSong }, blocks.length)}
        </p>
      </header>

      {/* On a computer the sentences scroll, and the rest stays. On a small screen only the buttons stay. */}
      <div
        className={cn(
          'mx-auto w-full max-w-[1440px] min-h-0 flex-1 max-desktop:overflow-y-auto desktop:grid desktop:grid-cols-[minmax(0,930px)_minmax(360px,1fr)] desktop:grid-rows-[auto_minmax(0,1fr)]',
          // The buttons never cover the field with the focus, also with "Reload" above them.
          isLoginEnded || asksForReload(errorMessage)
            ? 'max-desktop:scroll-pb-[calc(224px+max(16px,var(--edge-bottom)))]'
            : 'max-desktop:scroll-pb-[calc(160px+max(16px,var(--edge-bottom)))]',
        )}
      >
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
          className="px-5 pb-10 pt-6 tablet:px-8 desktop:col-start-1 desktop:row-span-2 desktop:row-start-1 desktop:overflow-y-auto desktop:pl-10 desktop:pr-9 desktop:pt-4"
          // The focus moves the "Add" buttons. So a press on a button does not take it: the button would move away before
          // the click. On a phone, the keyboard stays open too.
          onMouseDown={(event) => {
            if ((event.target as HTMLElement).closest('button')) {
              event.preventDefault()
            }
          }}
        >
          <p className="sr-only" role="status">
            {/* The same text a second time is read out only when something in it changed. */}
            {spaceNews ? `${spaceNews.text}${spaceNews.count % 2 ? '' : '\u00a0'}` : null}
          </p>
          {blocks.length === 0 ? (
            <p className="py-3 text-(--soft)">Add at least one {partName}. Then you can save.</p>
          ) : null}
          {blocks.length === 0 || blocks[0]?.tempId === currentId ? (
            <div className={addRowClassName}>
              <AddButton label={`Add a ${partName} at the start`} isAlone onClick={() => handleAddBlock(-1)} text={`Add a ${partName}`} />
            </div>
          ) : null}
          {blocks.map((block, index) => (
            <div key={block.tempId} onFocus={() => setCurrentId(block.tempId)}>
              <EditBlockRow
                block={block}
                index={index}
                isSong={isSong}
                onDelete={() => handleDeleteBlock(block.tempId)}
                onTextChange={(value) => handleBlockTextChange(block.tempId, value)}
                {...(block.isNew ? { textareaRef: focusNewBlock } : {})}
              />
              {block.tempId === addAfterId ? (
                <div className={addRowClassName}>
                  <AddButton
                    label={`Add a ${partName} after ${partName} ${index + 1}`}
                    onClick={() => handleAddBlock(index)}
                    text={`Add a ${partName}`}
                  />
                  {index < blocks.length - 1 ? (
                    <AddButton
                      // Not `disabled`: then the button loses the focus.
                      aria-disabled={blocks[index + 1]!.startsParagraph}
                      label={`Add a space after ${partName} ${index + 1}`}
                      onClick={() => setSpaceAfter(index, true)}
                      ref={addSpaceRef}
                      text="Add a space"
                    />
                  ) : null}
                </div>
              ) : null}
              {blocks[index + 1]?.startsParagraph ? (
                <SpaceRow
                  isNew={isSpaceAdded(blocks[index + 1]!)}
                  label={`Remove the space after ${partName} ${index + 1}`}
                  onRemove={() => setSpaceAfter(index, false)}
                />
              ) : null}
            </div>
          ))}
        </div>

        <div className="bg-(--paper) px-5 py-4 max-desktop:sticky max-desktop:bottom-0 max-desktop:pb-[max(16px,var(--edge-bottom))] max-desktop:z-10 max-desktop:border-t max-desktop:border-(--line) tablet:px-8 desktop:col-start-2 desktop:row-start-2 desktop:overflow-y-auto desktop:border-l desktop:border-(--line) desktop:pb-10 desktop:pt-8 min-[1440px]:pl-12 min-[1440px]:pr-10">
          <div className="desktop:border-t desktop:border-(--gridlo) desktop:pt-7">
            {isLoginEnded ? (
              <LoginEndedMessage className="mb-4" />
            ) : errorMessage ? (
              <ErrorMessage className="mb-4">{errorMessage}</ErrorMessage>
            ) : changes ? (
              <p className="mb-4 text-[17px]">{changes}</p>
            ) : null}
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              <Button
                className="max-tablet:flex-1"
                disabled={!canSave}
                onClick={() => void handleSave()}
                variant="primary"
                working={isSaving && 'Saving...'}
              >
                Save changes
              </Button>
              <Button className="min-h-[54px] px-4" onClick={handleDiscard} variant="plain">
                Discard
              </Button>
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

const isEdited = (block: EditBlock) => !block.isNew && block.korean !== block.originalKorean

/** "1 sentence changed, 1 new. 2 spaces added." */
function describeChanges({
  added,
  changed,
  deleted,
  isSong,
  spacesAdded,
  spacesRemoved,
}: {
  added: number
  changed: number
  deleted: number
  isSong: boolean
  spacesAdded: number
  spacesRemoved: number
}): string | null {
  const parts: string[] = []

  if (changed > 0) {
    parts.push(`${getPartCountLabel({ isSong }, changed)} changed`)
  }
  if (added > 0) {
    parts.push(parts.length > 0 ? `${added} new` : `${added} new ${getPartName({ isSong }, added)}`)
  }
  if (deleted > 0) {
    parts.push(parts.length > 0 ? `${deleted} deleted` : `${getPartCountLabel({ isSong }, deleted)} deleted`)
  }

  const spaces: string[] = []
  if (spacesAdded > 0) {
    spaces.push(`${getSpaceCountLabel(spacesAdded)} added`)
  }
  if (spacesRemoved > 0) {
    spaces.push(`${spaces.length > 0 ? spacesRemoved : getSpaceCountLabel(spacesRemoved)} removed`)
  }

  const texts = [parts, spaces].filter(({ length }) => length > 0).map((list) => `${list.join(', ')}.`)
  return texts.length > 0 ? texts.join(' ') : null
}

function EditBlockRow({
  block,
  index,
  isSong,
  onDelete,
  onTextChange,
  textareaRef,
}: {
  block: EditBlock
  index: number
  isSong: boolean
  onDelete: () => void
  onTextChange: (value: string) => void
  textareaRef?: (el: HTMLTextAreaElement | null) => void
}) {
  const tag = block.isNew ? 'New' : isEdited(block) ? 'Edited' : null

  return (
    <div className="grid grid-cols-[34px_minmax(0,1fr)_44px] items-start border-b border-(--gridlo) focus-within:border-(--ink) focus-within:shadow-[0_1px_0_var(--ink)] tablet:min-h-[74px] tablet:grid-cols-[62px_minmax(0,1fr)_74px_44px]">
      <span
        aria-hidden="true"
        className={cn(
          'pt-3.5 font-semibold tablet:pt-6',
          block.isNew ? 'text-(--red)' : 'text-(--soft)',
        )}
      >
        {index + 1}
      </span>
      <GrowingTextarea
        aria-label={`${isSong ? 'Line' : 'Sentence'} ${index + 1}`}
        className="w-full bg-transparent py-2 font-ko text-[19px] leading-[1.7] outline-none tablet:py-4 tablet:text-[24px]"
        lang="ko"
        onChange={(e) => onTextChange(e.target.value)}
        placeholder={isSong ? 'Write a line' : 'Write a Korean sentence'}
        value={block.korean}
        {...(textareaRef ? { ref: textareaRef } : {})}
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
