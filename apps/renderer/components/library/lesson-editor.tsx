import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { LibraryLesson, UpdateContentInput, UpdateContentResult } from '@sona/domain/contracts/content-library'

import { getLessonSource, type ContentBlockSummary } from '../../lib/content-library-filters'
import { explainError } from '../../lib/web-api'
import { ContentEditView } from '../reading/content-edit-view'
import { Button } from '../ui/button'
import { LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'

interface LessonEditorProps {
  lesson: LibraryLesson
  onBackToLibrary: () => void
  onClose: () => void
  onSave: (input: UpdateContentInput) => Promise<UpdateContentResult>
}

/** Loads the sentences, and then opens Edit lesson. */
export function LessonEditor({ lesson, onBackToLibrary, onClose, onSave }: LessonEditorProps) {
  const [blocks, setBlocks] = useState<ContentBlockSummary[] | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadCount, setLoadCount] = useState(0)

  useEffect(() => {
    let active = true
    setErrorMessage(null)
    window.sona.content.getContentBlocks(lesson.id).then(
      (loaded) => active && setBlocks(loaded),
      (error: unknown) => active && setErrorMessage(explainError(error, 'The sentences could not be loaded.')),
    )
    return () => {
      active = false
    }
  }, [lesson.id, loadCount])

  if (blocks) {
    return (
      <ContentEditView
        contentItemId={lesson.id}
        initialBlocks={blocks}
        initialDifficulty={lesson.difficulty}
        initialTitle={lesson.title}
        onDiscard={onClose}
        onSave={onSave}
        source={getLessonSource(lesson)}
      />
    )
  }

  return (
    <div className="flex h-dvh flex-col bg-(--paper)">
      <header className="flex h-[60px] shrink-0 items-center border-b border-(--line) px-2.5 tablet:h-16 tablet:px-6 desktop:px-8">
        <Button aria-label="Back to library" className="font-medium" onClick={onBackToLibrary} variant="plain">
          <ArrowLeft aria-hidden="true" className="size-5" />
          Library
        </Button>
      </header>
      {errorMessage ? (
        <LoadError
          className="px-5 py-7 tablet:px-10"
          message={errorMessage}
          onRetry={() => setLoadCount((count) => count + 1)}
        />
      ) : (
        <Loading className="flex-1" />
      )}
    </div>
  )
}
