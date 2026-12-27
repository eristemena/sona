'use client'

import { Plus, Trash2, X } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'

import { hasKorean } from '@sona/domain/content/korean-text'
import type { RequiredDifficultyLevel } from '@sona/domain/contracts/content-library'
import type { UpdateContentInput, UpdateContentResult } from '@sona/domain/contracts/content-library'

import { getPartCountLabel, getPartName, type ContentBlockSummary, type getLessonSource } from '../../lib/content-library-filters'
import { hasLoginEnded, useUnsavedText } from '../../lib/unsaved-text'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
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
  const [blocks, setBlocks] = useState<EditBlock[]>(() =>
    initialBlocks.map((b) => ({
      tempId: b.id,
      blockId: b.id,
      korean: b.korean,
      originalKorean: b.korean,
      isNew: false,
      sentenceOrdinal: b.sentenceOrdinal,
    })),
  )
  const [expected] = useState(() => ({
    title: initialTitle,
    difficulty: initialDifficulty,
    sentences: initialBlocks.map((b) => b.korean),
  }))
  const [deletedBlockIds, setDeletedBlockIds] = useState<string[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reviewCardWarning, setReviewCardWarning] = useState<string | null>(null)
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)
  /** The sentence that the learner is in. A new one can come after it. */
  const [currentId, setCurrentId] = useState<string | null>(null)
  const nextTempIdRef = useRef(1)

  const hasChanges = useMemo(() => {
    if (title !== initialTitle) return true
    if (difficulty !== initialDifficulty) return true
    if (deletedBlockIds.length > 0) return true
    if (blocks.some((b) => b.isNew)) return true
    if (blocks.some(isEdited)) return true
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

      return prev.filter((b) => b.tempId !== tempId)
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
    }

    setBlocks((prev) => {
      const next = [...prev]
      next.splice(afterIndex + 1, 0, newBlock)
      return next
    })
    setCurrentId(newTempId)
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

      blockOps.push({ op: 'add', korean: block.korean, insertAfterOrdinal })
    }

    return {
      contentItemId,
      ...(title !== initialTitle ? { title } : {}),
      ...(difficulty !== initialDifficulty ? { difficulty } : {}),
      blockOps,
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

  const focusNewBlock = useCallback((el: HTMLTextAreaElement | null) => {
    if (el && el.value === '') {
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

        <div className="px-5 pb-10 pt-6 tablet:px-8 desktop:col-start-1 desktop:row-span-2 desktop:row-start-1 desktop:overflow-y-auto desktop:pl-10 desktop:pr-9 desktop:pt-4">
          {blocks.length === 0 ? (
            <p className="py-3 text-(--soft)">Add at least one {partName}. Then you can save.</p>
          ) : null}
          {blocks.length === 0 || blocks[0]?.tempId === currentId ? (
            <AddBlockButton label={`Add a ${partName} at the start`} onClick={() => handleAddBlock(-1)} partName={partName} />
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
                <AddBlockButton
                  label={`Add a ${partName} after ${partName} ${index + 1}`}
                  onClick={() => handleAddBlock(index)}
                  partName={partName}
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

/** "1 sentence changed, 1 new." */
function describeChanges({
  added,
  changed,
  deleted,
  isSong,
}: {
  added: number
  changed: number
  deleted: number
  isSong: boolean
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

  return parts.length > 0 ? `${parts.join(', ')}.` : null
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

function AddBlockButton({ label, onClick, partName }: { label: string; onClick: () => void; partName: string }) {
  return (
    <Button
      aria-label={label}
      className="ml-[26px] font-medium text-(--soft) tablet:ml-[54px]"
      onClick={onClick}
      variant="plain"
    >
      <Plus aria-hidden="true" className="size-[18px]" />
      Add a {partName} here
    </Button>
  )
}
