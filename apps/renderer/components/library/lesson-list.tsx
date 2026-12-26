import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import { cn } from '../../lib/utils'
import { LessonRow, ROW } from './lesson-row'

interface LessonListProps {
  addedTexts: Map<string, string>
  /** The lesson that was open until now. */
  lastOpenId: string | null
  lessons: LibraryLesson[]
  onDelete: (lesson: LibraryLesson) => void
  onEdit: (id: string) => void
  onFocused: () => void
  onOpen: (id: string) => void
}

export function LessonList({
  addedTexts,
  lastOpenId,
  lessons,
  onDelete,
  onEdit,
  onFocused,
  onOpen,
}: LessonListProps) {
  return (
    // Only the first line of the list is dark, and a notice above has it.
    <ul className="[[data-notice]+&>li]:border-(--gridlo)">
      {lessons.map((lesson) => (
        <LessonRow
          addedText={addedTexts.get(lesson.id)}
          hasFocus={lesson.id === lastOpenId}
          key={lesson.id}
          lesson={lesson}
          onDelete={() => onDelete(lesson)}
          onEdit={() => onEdit(lesson.id)}
          onFocused={onFocused}
          onOpen={() => onOpen(lesson.id)}
        />
      ))}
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
