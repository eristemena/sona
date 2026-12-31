import { Play } from 'lucide-react'

import type { LessonToContinue } from '@sona/domain/content/home-dashboard'
import { hasKorean } from '@sona/domain/content/korean-text'

import { getPartName } from '../../lib/content-library-filters'
import { useFreeWidth } from '../../lib/use-free-width'
import { cn } from '../../lib/utils'
import { Button, type ButtonProps } from '../ui/button'
import { KoreanText } from '../ui/korean-text'
import { hasRoomForSquares, SentenceBar, SentenceSquares } from '../ui/progress-squares'

/** Its name, the sentence of now and how far it is. At the end of a round of cards. */
export function LessonPlace({ className, lesson }: { className?: string; lesson: LessonToContinue }) {
  return (
    <div className={className}>
      <h2 className="line-clamp-2 font-ko text-[24px] font-bold leading-[1.3] tablet:text-[27px]">
        <KoreanText>{lesson.title}</KoreanText>
      </h2>
      <p
        className="mb-4 mt-3 line-clamp-3 font-ko text-[19px] leading-[1.65] tablet:text-[20px]"
        lang={hasKorean(lesson.sentence) ? 'ko' : undefined}
      >
        {lesson.sentence}
      </p>
      <LessonSquares lesson={lesson} />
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
  /** Then there is a bar where the squares would be too narrow. */
  isOnToday?: boolean
  lesson: LessonToContinue
}) {
  const [ref, width] = useFreeWidth<HTMLDivElement>()
  const total = lesson.sentenceCount
  const done = lesson.isFinished ? total : lesson.sentenceNumber - 1
  const Progress = isOnToday && width > 0 && !hasRoomForSquares(total, width) ? SentenceBar : SentenceSquares

  return (
    <div className={className} ref={ref}>
      <Progress done={done} total={total} />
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
