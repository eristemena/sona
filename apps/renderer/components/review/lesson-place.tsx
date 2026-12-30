import { Play } from 'lucide-react'

import type { LessonToContinue } from '@sona/domain/content/home-dashboard'
import { hasKorean } from '@sona/domain/content/korean-text'

import { getPartName } from '../../lib/content-library-filters'
import { useFreeWidth } from '../../lib/use-free-width'
import { cn } from '../../lib/utils'
import { Button, type ButtonProps } from '../ui/button'
import { KoreanText } from '../ui/korean-text'
import { hasRoomForSquares, SentenceBar, SentenceSquares } from '../ui/progress-squares'

/**
 * Its name, the sentence of now and how far it is. On Today a phone has less room: the name has one row, and the parts
 * stand in the rows of the sheet around them, after its first one.
 */
export function LessonPlace({
  className,
  isOnToday = false,
  lesson,
}: {
  className?: string
  isOnToday?: boolean
  lesson: LessonToContinue
}) {
  return (
    <div className={cn(className, isOnToday && 'max-tablet:contents')}>
      <h2
        className={cn(
          'line-clamp-2 font-ko text-[24px] font-bold leading-[1.3] tablet:text-[27px]',
          // Not a clamp of one row: that one ends at a word, and leaves half of the row empty.
          isOnToday && 'max-tablet:order-1 max-tablet:mt-1 max-tablet:block max-tablet:w-full max-tablet:truncate max-tablet:text-[20px]',
        )}
      >
        <KoreanText>{lesson.title}</KoreanText>
      </h2>
      <p
        className={cn(
          'mb-4 mt-3 line-clamp-3 font-ko text-[19px] leading-[1.65] tablet:text-[20px]',
          isOnToday &&
            'max-tablet:order-1 max-tablet:mb-3 max-tablet:mt-1.5 max-tablet:line-clamp-2 max-tablet:w-full max-tablet:text-[17px] max-tablet:leading-[1.55]',
        )}
        lang={hasKorean(lesson.sentence) ? 'ko' : undefined}
      >
        {lesson.sentence}
      </p>
      <LessonSquares className={cn(isOnToday && 'max-tablet:order-1 max-tablet:min-w-0 max-tablet:flex-1')} isOnToday={isOnToday} lesson={lesson} />
    </div>
  )
}

/** How far it is. A finished lesson has only red squares, also when the learner reads it again. */
export function LessonSquares({
  className,
  isOnToday = false,
  lesson,
}: {
  className?: string
  /** Then a phone shows a bar where the squares would be too narrow. */
  isOnToday?: boolean
  lesson: LessonToContinue
}) {
  const [ref, width] = useFreeWidth<HTMLDivElement>()
  const total = lesson.sentenceCount
  const done = lesson.isFinished ? total : lesson.sentenceNumber - 1
  const hasBar = isOnToday && width > 0 && !hasRoomForSquares(total, width)

  return (
    <div className={className} ref={ref}>
      <SentenceSquares className={cn(hasBar && 'max-tablet:hidden')} done={done} total={total} />
      {hasBar ? <SentenceBar className="tablet:hidden" done={done} total={total} /> : null}
    </div>
  )
}

/** The main button that opens a lesson. */
export function ReadButton({ className, lesson, ...props }: ButtonProps & { lesson: LessonToContinue }) {
  return (
    <Button className={cn('max-tablet:w-full', className)} variant="primary" {...props}>
      <Play aria-hidden="true" className="size-[17px] fill-current" />
      {lesson.isFinished ? 'Read again' : `Read from ${getPartName(lesson)} ${lesson.sentenceNumber}`}
    </Button>
  )
}
