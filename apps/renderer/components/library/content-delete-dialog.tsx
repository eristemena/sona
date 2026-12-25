'use client'

import { useState } from 'react'

import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import { getSentenceCountLabel } from '../../lib/content-library-filters'
import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import { ErrorMessage } from '../ui/error-message'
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
      <Dialog onClose={onClose} open title={`${item.title} stays.`}>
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
      title={`Delete ${item.title}?`}
      working={isDeleting && 'Deleting...'}
      yesLabel="Delete lesson"
    >
      {item.blockCount === 1
        ? 'The lesson and its sentence go away.'
        : `The lesson and its ${getSentenceCountLabel(item.blockCount)} go away.`}{' '}
      You cannot undo this.
    </Question>
  )
}
