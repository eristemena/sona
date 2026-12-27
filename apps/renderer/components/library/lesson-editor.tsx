import { useEffect, useState } from 'react'

import type { LibraryLesson, UpdateContentInput, UpdateContentResult } from '@sona/domain/contracts/content-library'

import { getLessonSource, getPartName, type ContentBlockSummary } from '../../lib/content-library-filters'
import { explainError } from '../../lib/web-api'
import { ContentEditView } from '../reading/content-edit-view'
import { LessonFrame } from './lesson-frame'

interface LessonEditorProps {
  lesson: LibraryLesson
  onBackToLibrary: () => void
  onClose: () => void
  onSave: (input: UpdateContentInput) => Promise<UpdateContentResult>
}

/** Loads the sentences, and then opens Edit lesson. */
export function LessonEditor({ lesson, onBackToLibrary, onClose, onSave }: LessonEditorProps) {
  const { isSong } = lesson
  const [blocks, setBlocks] = useState<ContentBlockSummary[] | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadCount, setLoadCount] = useState(0)

  useEffect(() => {
    let active = true
    setErrorMessage(null)
    window.sona.content.getContentBlocks(lesson.id).then(
      (loaded) => active && setBlocks(loaded),
      (error: unknown) => active && setErrorMessage(explainError(error, `The ${getPartName({ isSong }, 2)} could not be loaded.`)),
    )
    return () => {
      active = false
    }
  }, [isSong, lesson.id, loadCount])

  if (blocks) {
    return (
      <ContentEditView
        contentItemId={lesson.id}
        initialBlocks={blocks}
        initialDifficulty={lesson.difficulty}
        initialTitle={lesson.title}
        isSong={isSong}
        onDiscard={onClose}
        onSave={onSave}
        source={getLessonSource(lesson)}
      />
    )
  }

  return (
    <LessonFrame
      errorMessage={errorMessage}
      onBackToLibrary={onBackToLibrary}
      onRetry={() => setLoadCount((count) => count + 1)}
    />
  )
}
