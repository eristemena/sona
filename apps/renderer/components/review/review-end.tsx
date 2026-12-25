'use client'

import { Plus } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

import { useFreeWidth } from '../../lib/use-free-width'
import { useHomeDashboard } from '../../lib/use-home-dashboard'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ErrorMessage, LoadError } from '../ui/error-message'
import { SentenceSquares } from '../ui/progress-squares'
import { TextSquares } from '../ui/text-squares'
import { LessonPlace, ReadButton } from './lesson-place'

interface ReviewEndProps {
  /** How many cards were rated in this round. 0 when there was nothing to review. */
  cardsDone: number
  isStartingRound: boolean
  /** What happened to the last card, or what failed. */
  message: ReactNode
  /** How many cards the next round has. */
  moreCards: number
  onAddLesson: () => void
  onMore: () => void
  onRead: (contentItemId: string) => void
  onStop: () => void
  /** Why the next round did not start. It stands beside the button. */
  roundFailure: string | null
}

/** After a round, and when nothing is due. */
export function ReviewEnd({
  cardsDone,
  isStartingRound,
  message,
  moreCards,
  onAddLesson,
  onMore,
  onRead,
  onStop,
  roundFailure,
}: ReviewEndProps) {
  const { snapshot, errorMessage, reload } = useHomeDashboard()
  const [widthRef, width] = useFreeWidth<HTMLDivElement>()
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), [])

  const lesson = snapshot?.lesson ?? null
  const loadError = errorMessage ? <LoadError message={errorMessage} onRetry={() => void reload()} /> : null
  const strip = message ? <div className="border-t border-(--gridlo) px-5 py-3 tablet:px-16">{message}</div> : null
  const addButton = (
    <Button className="max-tablet:w-full" onClick={onAddLesson} variant="primary">
      <Plus aria-hidden="true" className="size-5" />
      Add a lesson
    </Button>
  )

  if (cardsDone === 0) {
    return (
      <section aria-label="Review" className="sheet flex min-h-[calc(100dvh-139px)] tablet:min-h-[calc(100dvh-112px)] flex-col">
        <div className="flex flex-1 flex-col justify-center px-5 py-10 tablet:px-16">
          <h1 className="title outline-none tablet:text-[46px]" ref={titleRef} tabIndex={-1}>
            No words to review now.
          </h1>
          <p className="mt-2 text-(--soft) tablet:text-[19px]">Your next words come from what you read.</p>
          <div className="mt-10 min-h-[220px] tablet:mt-14" ref={widthRef}>
            {loadError ??
              (lesson ? (
                <>
                  <h2 className="mb-6 line-clamp-2 font-ko text-[24px] font-bold leading-[1.3] tablet:text-[30px]">
                    {lesson.title}
                  </h2>
                  <TextSquares sentence={lesson.sentence} width={width} />
                  <SentenceSquares
                    className="mb-8 mt-6"
                    done={lesson.isFinished ? lesson.sentenceCount : lesson.sentenceNumber - 1}
                    total={lesson.sentenceCount}
                  />
                  <ReadButton lesson={lesson} onClick={() => onRead(lesson.contentItemId)} />
                </>
              ) : snapshot ? (
                addButton
              ) : null)}
          </div>
        </div>
        {strip}
      </section>
    )
  }

  return (
    <section aria-label="Review" className="sheet flex min-h-[calc(100dvh-139px)] tablet:min-h-[calc(100dvh-112px)] flex-col">
      <div className="grid flex-1 content-center items-center gap-x-[72px] gap-y-9 px-5 py-10 tablet:px-16 desktop:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
        <div>
          <div aria-hidden="true" className={cn('flex max-w-[640px] items-start gap-px', cardsDone > 7 && 'flex-wrap')}>
            {Array.from({ length: cardsDone }, (_, index) => (
              <i
                className="aspect-square min-w-0 bg-(--red)"
                key={index}
                style={{ width: squareSize(cardsDone) }}
              />
            ))}
          </div>
          <h1
            className="mt-8 font-ko text-[32px] font-bold leading-[1.2] outline-none tablet:mt-10 tablet:text-[46px]"
            ref={titleRef}
            tabIndex={-1}
          >
            {cardsDone === 1 ? 'One word done.' : `${NUMBER_WORDS[cardsDone - 1] ?? cardsDone} words done.`}
          </h1>
          <p className="mt-2 min-h-7 text-(--soft) tablet:text-[19px]">
            {snapshot ? describeStudyDay(snapshot.studyDays.today, snapshot.studyDays.total) : null}
          </p>
        </div>

        <div className="border-(--grid) max-desktop:border-t max-desktop:pt-8 desktop:border-l desktop:py-8 desktop:pl-14">
          {loadError ?? (
            <div className="min-h-[190px]">
              {lesson ? (
                <>
                  <p className="tablet:text-[19px]">{lesson.isFinished ? 'Stop here, or read a lesson again.' : 'Stop here, or go on with your lesson.'}</p>
                  <LessonPlace className="mt-6" lesson={lesson} />
                </>
              ) : null}
            </div>
          )}
          <div className="mt-7 grid gap-3">
            {lesson ? (
              <ReadButton lesson={lesson} onClick={() => onRead(lesson.contentItemId)} />
            ) : null}
            {roundFailure ? <ErrorMessage>{roundFailure}</ErrorMessage> : null}
            {moreCards > 0 ? (
              <Button
                className="min-h-[54px] text-[17px]"
                onClick={onMore}
                variant={snapshot && !lesson ? 'primary' : 'secondary'}
                working={isStartingRound && 'Loading...'}
              >
                {moreCards} more {moreCards === 1 ? 'word' : 'words'}
              </Button>
            ) : null}
            <Button className="min-h-[54px] text-[17px]" onClick={onStop} variant="plain">
              Done for today
            </Button>
          </div>
        </div>
      </div>
      {strip}
    </section>
  )
}

const NUMBER_WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

/** Five squares fill a phone. More get smaller, so they need only some rows. */
const squareSize = (count: number) => (count <= 7 ? 'min(88px, 15vw)' : count <= 20 ? 'min(56px, 11vw)' : '32px')

function describeStudyDay(today: string, total: number): string {
  const [, month, day] = today.split('-').map(Number)
  const ending =
    total % 100 >= 11 && total % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[total % 10] ?? 'th')

  return `${month}월 ${day}일, your ${total}${ending} study day.`
}
