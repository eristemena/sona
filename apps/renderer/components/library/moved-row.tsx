import { useEffect, useRef } from 'react'

import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import { MOVE_FAILED_MESSAGE } from '../../lib/use-content-library'
import { Button } from '../ui/button'
import { KoreanText } from '../ui/korean-text'
import { MovedTick, ROW } from './lesson-row'

interface MovedRowProps {
  /** "Undo" did not work. */
  hasFailed: boolean
  lesson: LibraryLesson
  onUndo: () => void
}

/** In the place of a row that left the open filter. The status line of the page says it to a screen reader. */
export function MovedRow({ hasFailed, lesson, onUndo }: MovedRowProps) {
  const undoRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    // The three dots had the focus, and they are gone. A learner who does something else keeps their place.
    if (document.activeElement === document.body) {
      undoRef.current?.focus()
    }
  }, [])

  return (
    <li
      className={`${ROW} flex items-center justify-between gap-x-5 py-1! max-tablet:min-h-[72px] tablet:min-h-[87px] desktop:h-auto! desktop:min-h-[66px]`}
    >
      <span className="flex min-w-0 items-start gap-x-2.5">
        <span className="mt-[3px]">
          <MovedTick />
        </span>
        <span className="min-w-0">
          “<KoreanText>{lesson.title}</KoreanText>” {lesson.isSong ? 'is in Songs now.' : 'is not in Songs any more.'}
          {hasFailed ? <span className="block font-medium text-(--red)">{MOVE_FAILED_MESSAGE}</span> : null}
        </span>
      </span>
      <Button
        className="-mr-2 underline decoration-1 underline-offset-4"
        onClick={onUndo}
        ref={undoRef}
        variant="plain"
      >
        Undo
      </Button>
    </li>
  )
}
