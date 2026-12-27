'use client'

import { useState } from 'react'

import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import { getPartCountLabel, getPartName } from '../../lib/content-library-filters'
import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import { ErrorMessage } from '../ui/error-message'
import { KoreanText } from '../ui/korean-text'
import { Question } from '../ui/question'

interface ContentDeleteDialogProps {
  item: LibraryLesson
  onClose: () => void
  onDeleted: () => void
  /** Returns the reason when the lesson stays. */
  onDelete: (contentItemId: string) => Promise<string | null>
}

export function ContentDeleteDialog({ item, onClose, onDelete, onDeleted }: ContentDeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  /** The three dots of the row. The second dialog opens after the first one is gone. */
  const [opener] = useState(() => document.activeElement as HTMLElement | null)

  async function handleDelete() {
    setIsDeleting(true)
    const reason = await onDelete(item.id)
    setIsDeleting(false)

    if (reason) {
      setRefusal(reason)
    } else {
      onDeleted()
    }
  }

  if (refusal) {
    return (
      <Dialog onClose={onClose} open opener={opener} title={<KoreanText>{`${item.title} stays.`}</KoreanText>}>
        <ErrorMessage className="mt-4 text-[17px]">{refusal}</ErrorMessage>
        <Button className="mt-8" onClick={onClose} variant="primary">
          Close
        </Button>
      </Dialog>
    )
  }

  return (
    <Question
      noLabel="Keep it"
      onNo={onClose}
      onYes={() => void handleDelete()}
      open
      title={<KoreanText>{`Delete ${item.title}?`}</KoreanText>}
      working={isDeleting && 'Deleting...'}
      yesLabel="Delete lesson"
    >
      {item.blockCount === 1
        ? `The lesson and its ${getPartName(item)} go away.`
        : `The lesson and its ${getPartCountLabel(item, item.blockCount)} go away.`}{' '}
      You cannot undo this.
    </Question>
  )
}
