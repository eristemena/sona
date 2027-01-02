import type { LibraryFilter, LibraryLesson } from '@sona/domain/contracts/content-library'

import type { FoundMark } from '@sona/domain/content/word-search'

import { fitsFilter } from '../../lib/content-library-filters'
import type { LastMove } from '../../lib/use-content-library'
import { cn } from '../../lib/utils'
import { LessonRow, ROW } from './lesson-row'
import { MovedRow } from './moved-row'

interface LessonListProps {
  addedTexts: Map<string, string>
  filter: LibraryFilter
  /** The lesson that was open until now, or that came back with "Undo". */
  focus: { id: string; at: 'name' | 'menu' } | null
  lastMove: LastMove | null
  lessons: LibraryLesson[]
  /** The found words in the names. */
  marks: Map<string, FoundMark[]> | null
  onDelete: (lesson: LibraryLesson) => void
  onEdit: (id: string) => void
  onFocused: () => void
  onMove: (lesson: LibraryLesson, undo?: boolean) => void
  onOpen: (id: string) => void
}

export function LessonList({
  addedTexts,
  filter,
  focus,
  lastMove,
  lessons,
  marks,
  onDelete,
  onEdit,
  onFocused,
  onMove,
  onOpen,
}: LessonListProps) {
  return (
    // Only the first line of the list is dark, and a notice above has it.
    <ul className="[[data-notice]+&>li]:border-(--gridlo)">
      {lessons.map((lesson) => {
        const move = lastMove?.id === lesson.id ? lastMove : null

        return fitsFilter(lesson, filter) ? (
          <LessonRow
            addedText={addedTexts.get(lesson.id)}
            focus={lesson.id === focus?.id ? focus.at : null}
            isMoved={move?.isDone ?? false}
            isNotMoved={move?.hasFailed ?? false}
            key={lesson.id}
            lesson={lesson}
            marks={marks?.get(lesson.id)}
            onDelete={() => onDelete(lesson)}
            onEdit={() => onEdit(lesson.id)}
            onFocused={onFocused}
            onMove={() => onMove(lesson)}
            onOpen={() => onOpen(lesson.id)}
          />
        ) : (
          <MovedRow
            hasFailed={move?.hasFailed ?? false}
            key={lesson.id}
            lesson={lesson}
            onUndo={() => onMove(lesson, true)}
          />
        )
      })}
    </ul>
  )
}

/** The lessons are on their way. */
export function EmptyList() {
  return (
    <div className="after-a-moment" role="status">
      <span className="sr-only">Loading</span>
      <div aria-hidden="true">
        {Array.from({ length: 11 }, (_, row) => (
          <div className={cn(ROW, 'flex flex-col justify-center gap-3 max-desktop:h-[84px] desktop:flex-row desktop:items-center desktop:justify-start')} key={row}>
            <i className="h-4 w-[min(70%,240px)] bg-(--gridlo) desktop:mr-auto" />
            <i className="h-[13px] w-full max-w-[320px] border border-(--gridlo)" />
            <i className="hidden h-4 w-14 bg-(--gridlo) desktop:ml-24 desktop:mr-8 desktop:block" />
          </div>
        ))}
      </div>
    </div>
  )
}
