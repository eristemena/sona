import { Check } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'

import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import type { FoundMark } from '@sona/domain/content/word-search'

import { lessonAddress } from '../../lib/address'
import { getKindLabel, getPartCountLabel } from '../../lib/content-library-filters'
import { MOVE_FAILED_MESSAGE } from '../../lib/use-content-library'
import { cn } from '../../lib/utils'
import { KoreanText } from '../ui/korean-text'
import { PageLink } from '../ui/page-link'
import { SentenceSquares } from '../ui/progress-squares'
import { LessonMenu, type MenuOption } from './lesson-menu'

/** The columns of a computer. The empty rows have them too. */
export const ROW =
  'relative border-t border-(--gridlo) first:border-(--grid) max-desktop:pb-[14px] max-desktop:pt-1 desktop:h-[66px]'

/** The red tick of a move that worked. */
export const MovedTick = () => (
  <Check aria-hidden="true" className="size-[18px] shrink-0 text-(--red)" strokeWidth={2.4} />
)

interface LessonRowProps {
  /** "added 3 August", when another lesson has the same name. */
  addedText: string | undefined
  lesson: LibraryLesson
  /** The found words in its name. */
  marks?: FoundMark[] | undefined
  /** The place that gets the focus: its name when it was open until now, its menu after "Undo". */
  focus: 'name' | 'menu' | null
  /** It just came into Songs, or out of it. */
  isMoved: boolean
  /** It should have, and the server did not do it. */
  isNotMoved: boolean
  onDelete: () => void
  onEdit: () => void
  onFocused: () => void
  onMove: () => void
  onOpen: () => void
}

export function LessonRow({
  addedText,
  focus,
  isMoved,
  isNotMoved,
  lesson,
  marks,
  onDelete,
  onEdit,
  onFocused,
  onMove,
  onOpen,
}: LessonRowProps) {
  const id = useId()
  const openRef = useRef<HTMLAnchorElement | null>(null)
  const { blockCount, place, title } = lesson
  const hasFocus = focus === 'name'
  const placeText = !place
    ? getPartCountLabel(lesson, blockCount)
    : place.isFinished
      ? 'finished'
      : `${place.sentenceNumber} of ${blockCount}`
  const options: MenuOption[] = [
    { label: 'Edit', onChoose: onEdit },
    ...(lesson.sourceType === 'generated'
      ? []
      : [{ label: lesson.isSong ? 'Take out of Songs' : 'Move to Songs', onChoose: onMove }]),
    { label: 'Delete', isDanger: true, onChoose: onDelete },
  ]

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
        isNotMoved && 'desktop:h-auto desktop:min-h-[66px] desktop:pb-[14px] desktop:pt-[11px]',
      )}
    >
      <div className="flex min-w-0 items-baseline gap-x-3 max-tablet:flex-wrap">
        <PageLink
          aria-describedby={`${id}-added ${id}-place ${id}-kind`}
          className="lesson-name min-w-0 truncate py-1 text-left after:absolute after:inset-0 group-hover:text-(--red) focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-(--ink)"
          href={lessonAddress(lesson.id)}
          onOpen={onOpen}
          ref={openRef}
          title={title}
        >
          <span className="sr-only">Open </span>
          <KoreanText marks={marks}>{title}</KoreanText>
        </PageLink>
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
        {getKindLabel(lesson)}, <span lang="ko">{lesson.difficultyBadge}</span>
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
          !isMoved && !place && 'text-(--soft)',
          !isMoved && place?.isFinished && 'font-semibold text-(--red)',
        )}
        id={`${id}-place`}
      >
        {isMoved ? (
          <>
            <span className="sr-only">{placeText}</span>
            {/* The status line of the page says it to a screen reader. */}
            <span aria-hidden="true" className="inline-flex items-center gap-[7px] font-semibold">
              <MovedTick />
              <span>Moved</span>
            </span>
          </>
        ) : (
          placeText
        )}
      </p>

      <div className="-mr-3 justify-self-end">
        <LessonMenu hasFocus={focus === 'menu'} onFocused={onFocused} options={options} title={title} />
      </div>
      {isNotMoved ? (
        <p className="col-span-full font-medium text-(--red) max-desktop:row-start-3 max-desktop:mt-1.5">
          {MOVE_FAILED_MESSAGE}
        </p>
      ) : null}
    </li>
  )
}
