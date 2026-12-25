'use client'

import { Plus, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { RequiredDifficultyLevel } from '@sona/domain/contracts/content-library'
import type { UpdateContentInput, UpdateContentResult } from '@sona/domain/contracts/content-library'

import type { ContentBlockSummary } from '../../lib/content-library-filters'
import { hasLoginEnded, useUnsavedText } from '../../lib/unsaved-text'
import { Button } from '../ui/button'
import { ChoiceButtons, LEVEL_OPTIONS } from '../ui/choice-buttons'
import { ErrorMessage, LoginEndedMessage } from '../ui/error-message'
import { Field, fieldClassName } from '../ui/field'
import { Question } from '../ui/question'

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
  onSave: (input: UpdateContentInput) => Promise<UpdateContentResult>
  onDiscard: () => void
}

export function ContentEditView({
  contentItemId,
  initialTitle,
  initialDifficulty,
  initialBlocks,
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
    if (blocks.some((b) => !b.isNew && b.korean !== b.originalKorean)) return true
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
      if (!block.isNew && block.blockId && block.korean !== block.originalKorean) {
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

  return (
    <section aria-label="Edit lesson" className="flex flex-1 flex-col bg-(--paper)">
      {/* The message stays in view while the sentences scroll. */}
      <header className="sticky top-0 z-30 border-b border-(--line) bg-(--paper) px-3 tablet:px-6 desktop:px-8">
        <div className="grid min-h-[70px] grid-cols-[1fr_auto] items-center gap-3 tablet:grid-cols-[1fr_auto_1fr]">
          <Button className="justify-self-start font-medium" onClick={handleDiscard} variant="plain">
            <X aria-hidden="true" className="size-5" />
            Stop editing
          </Button>
          <h1 className="hidden font-ko text-[20px] font-bold tablet:block">Edit lesson</h1>
          <Button
            className="justify-self-end px-[18px] tablet:px-[26px]"
            disabled={!canSave}
            onClick={() => void handleSave()}
            variant="primary"
            working={isSaving && 'Saving...'}
          >
            Save changes
          </Button>
        </div>
        {isLoginEnded ? (
          <LoginEndedMessage className="pb-3" />
        ) : errorMessage ? (
          <ErrorMessage className="pb-3">{errorMessage}</ErrorMessage>
        ) : null}
      </header>

      <div className="mx-auto w-full max-w-[860px] flex-1 px-5 py-8 tablet:px-10">
        <Field label="Title">
          <input className={fieldClassName} onChange={(e) => setTitle(e.target.value)} type="text" value={title} />
        </Field>

        <div className="mt-7">
          <p className="mb-2 font-semibold">Level</p>
          <ChoiceButtons label="Level" onChange={setDifficulty} options={LEVEL_OPTIONS} value={difficulty} />
        </div>

        <h2 className="section-title mt-10">
          {blocks.length} {blocks.length === 1 ? 'sentence' : 'sentences'}
        </h2>
        {blocks.length === 0 ? (
          <p className="mt-3 text-(--soft)">Add at least one sentence. Then you can save.</p>
        ) : null}

        <div className="mt-3">
          <AddBlockButton onClick={() => handleAddBlock(-1)} />
          {blocks.map((block, index) => (
            <div key={block.tempId} onFocus={() => setCurrentId(block.tempId)}>
              <EditBlockRow
                block={block}
                index={index}
                onDelete={() => handleDeleteBlock(block.tempId)}
                onTextChange={(value) => handleBlockTextChange(block.tempId, value)}
                {...(block.isNew ? { textareaRef: focusNewBlock } : {})}
              />
              {block.tempId === addAfterId ? <AddBlockButton onClick={() => handleAddBlock(index)} /> : null}
            </div>
          ))}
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

function EditBlockRow({
  block,
  index,
  onDelete,
  onTextChange,
  textareaRef,
}: {
  block: EditBlock
  index: number
  onDelete: () => void
  onTextChange: (value: string) => void
  textareaRef?: (el: HTMLTextAreaElement | null) => void
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const isModified = !block.isNew && block.korean !== block.originalKorean

  useEffect(() => {
    // Only for a browser that cannot do it itself.
    const el = ref.current
    if (el && !window.CSS?.supports?.('field-sizing', 'content')) {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
  }, [block.korean])

  return (
    <div className="flex items-start gap-3 border-b border-(--gridlo) focus-within:border-(--ink)">
      <span aria-hidden="true" className="w-6 shrink-0 pt-4 text-[13px] font-medium text-(--soft)">
        {index + 1}
      </span>
      <textarea
        aria-label={`Sentence ${index + 1}`}
        className="min-w-0 flex-1 resize-none bg-transparent py-2 font-ko [field-sizing:content] text-[19px] leading-[1.7] outline-none tablet:text-[24px]"
        lang="ko"
        onChange={(e) => onTextChange(e.target.value)}
        placeholder="Write a Korean sentence"
        ref={(el) => {
          ref.current = el
          textareaRef?.(el)
        }}
        rows={1}
        value={block.korean}
      />
      {block.isNew || isModified ? (
        <span className="shrink-0 pt-4 text-[13px] font-medium text-(--soft)">{block.isNew ? 'New' : 'Edited'}</span>
      ) : null}
      <button
        aria-label={`Delete sentence ${index + 1}`}
        className="mt-1 grid size-11 shrink-0 place-items-center rounded-[3px] text-(--soft) hover:bg-(--gridlo) hover:text-(--ink)"
        onClick={onDelete}
        type="button"
      >
        <Trash2 aria-hidden="true" className="size-[18px]" />
      </button>
    </div>
  )
}

function AddBlockButton({ onClick }: { onClick: () => void }) {
  return (
    <Button className="my-1 ml-6 font-medium text-(--soft)" onClick={onClick} variant="plain">
      <Plus aria-hidden="true" className="size-[18px]" />
      Add a sentence here
    </Button>
  )
}
