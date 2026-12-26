import { useEffect, useId, useRef } from 'react'

import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import { getSentenceCountLabel, getSourceTypeLabel } from '../../lib/content-library-filters'
import { cn } from '../../lib/utils'
import { KoreanText } from '../ui/korean-text'
import { SentenceSquares } from '../ui/progress-squares'
import { LessonMenu } from './lesson-menu'

/** The columns of a computer. The empty rows have them too. */
export const ROW =
  'relative border-t border-(--gridlo) first:border-(--grid) max-desktop:pb-[14px] max-desktop:pt-1 desktop:h-[66px]'

interface LessonRowProps {
  /** "added 3 August", when another lesson has the same name. */
  addedText: string | undefined
  lesson: LibraryLesson
  /** It was open until now. */
  hasFocus: boolean
  onDelete: () => void
  onEdit: () => void
  onFocused: () => void
  onOpen: () => void
}

export function LessonRow({ addedText, hasFocus, lesson, onDelete, onEdit, onFocused, onOpen }: LessonRowProps) {
  const id = useId()
  const openRef = useRef<HTMLButtonElement | null>(null)
  const { blockCount, place, title } = lesson

  useEffect(() => {
    if (hasFocus) {
      openRef.current?.focus()
      // Only once, and not again when the learner searches.
      onFocused()
    }
  }, [hasFocus, onFocused])

  return (
    <li
      className={cn(
        ROW,
        'group grid items-center gap-x-4 max-tablet:grid-cols-[minmax(0,1fr)_auto_44px] max-tablet:gap-x-2',
        'tablet:grid-cols-[minmax(0,1fr)_auto_44px] desktop:grid-cols-[minmax(0,300px)_130px_minmax(0,1fr)_96px_44px] min-[1440px]:grid-cols-[minmax(0,384px)_134px_minmax(0,1fr)_96px_44px]',
      )}
    >
      <div className="flex min-w-0 items-baseline gap-x-3 max-tablet:flex-wrap">
        <button
          aria-describedby={`${id}-added ${id}-place ${id}-kind`}
          className="lesson-name min-w-0 truncate py-1 text-left after:absolute after:inset-0 group-hover:text-(--red) focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-(--ink)"
          onClick={onOpen}
          ref={openRef}
          title={title}
          type="button"
        >
          <span className="sr-only">Open </span>
          <KoreanText>{title}</KoreanText>
        </button>
        {addedText ? (
          <span className="shrink-0 text-(--soft) max-tablet:pb-1.5 max-tablet:text-[14px]" id={`${id}-added`}>
            {addedText}
          </span>
        ) : null}
      </div>

      <p
        className="text-(--soft) max-tablet:hidden max-desktop:col-start-2 max-desktop:row-start-2 max-desktop:text-right"
        id={`${id}-kind`}
      >
        {getSourceTypeLabel(lesson.sourceType)}, <span lang="ko">{lesson.difficultyBadge}</span>
      </p>

      <SentenceSquares
        className="max-w-[640px] max-desktop:row-start-2 max-tablet:col-span-3 max-tablet:h-[9px] max-tablet:gap-px max-tablet:[&>i]:max-w-[11px]"
        done={!place ? 0 : place.isFinished ? blockCount : place.sentenceNumber - 1}
        isNew={!place}
        total={blockCount}
      />

      <p
        className={cn(
          'whitespace-nowrap text-right max-tablet:text-[15px]',
          !place && 'text-(--soft)',
          place?.isFinished && 'font-semibold text-(--red)',
        )}
        id={`${id}-place`}
      >
        {!place
          ? getSentenceCountLabel(blockCount)
          : place.isFinished
            ? 'finished'
            : `${place.sentenceNumber} of ${blockCount}`}
      </p>

      <div className="-mr-3 justify-self-end">
        <LessonMenu onDelete={onDelete} onEdit={onEdit} title={title} />
      </div>
    </li>
  )
}
