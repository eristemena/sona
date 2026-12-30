'use client'

import { Play, Plus } from 'lucide-react'
import { useEffect, useId, type ReactNode } from 'react'

import type {
  HomeDashboardSnapshot,
  LessonToContinue,
  RecentVocabularyItem,
  StudyDays,
} from '@sona/domain/content/home-dashboard'
import type { ReviewQueueCard } from '@sona/domain/content/review-card'

import { getPartName } from '../../lib/content-library-filters'
import { useFreeWidth } from '../../lib/use-free-width'
import { useHomeDashboard } from '../../lib/use-home-dashboard'
import { usePageTitle } from '../../lib/use-page-title'
import { useReviewKeys } from '../../lib/use-review-keys'
import { useReviewSentenceAudio } from '../../lib/use-review-sentence-audio'
import { cn } from '../../lib/utils'
import { Today } from '../shell/main-menu'
import { Button } from '../ui/button'
import { LoadError } from '../ui/error-message'
import { KeyHint } from '../ui/key-hint'
import { KoreanText } from '../ui/korean-text'
import { Loading } from '../ui/loading'
import { Logo } from '../ui/logo'
import { langOf } from '../ui/meaning-text'
import { PracticeSquares } from '../ui/practice-squares'
import { SoundButton } from '../ui/sound-button'
import { TextSquares } from '../ui/text-squares'
import { BasicWords } from './basic-words'
import { LessonPlace, LessonSquares, ReadButton } from './lesson-place'
import { SentenceSoundText } from './sentence-sound-text'
import { SentenceWithWord } from './sentence-with-word'
import { StudyCalendar } from './study-calendar'

interface HomeDashboardScreenProps {
  onAddLesson: () => void
  /** Opens "Build from meaning". */
  onBuild: () => void
  onDueCountChange: (dueCount: number | null) => void
  /** Opens "Listen and build". */
  onListen: () => void
  onRead: (contentItemId: string) => void
  /** Opens Review with the answer of this card. */
  onShowMeaning: (reviewCardId: string) => void
}

/** One thing to start with. All other things are smaller. */
export function HomeDashboardScreen({
  onAddLesson,
  onBuild,
  onDueCountChange,
  onListen,
  onRead,
  onShowMeaning,
}: HomeDashboardScreenProps) {
  const { snapshot, errorMessage, reload } = useHomeDashboard()
  usePageTitle('Today')

  useEffect(() => {
    if (snapshot || errorMessage) {
      onDueCountChange(errorMessage ? null : snapshot!.dueCount)
    }
  }, [errorMessage, onDueCountChange, snapshot])

  if (errorMessage) {
    return (
      <>
        <PhoneTop />
        <section className="sheet px-5 py-7 tablet:px-10 tablet:py-9">
          <h1 className="title mb-5">Today</h1>
          <LoadError message={errorMessage} onRetry={() => void reload()} />
        </section>
      </>
    )
  }

  if (!snapshot) {
    return (
      <>
        <PhoneTop />
        <Loading className="sheet h-[60vh]" />
      </>
    )
  }

  const { firstCard, hasLinesToBuild, hasMeaningsToBuild, lesson, recentVocabulary, studyDays } = snapshot
  const exercises = [
    ...(hasLinesToBuild ? [{ ...LISTEN_AND_BUILD, onStart: onListen }] : []),
    ...(hasMeaningsToBuild ? [{ ...BUILD_FROM_MEANING, onStart: onBuild }] : []),
  ]
  const hasSideSheets = Boolean(!lesson || firstCard || exercises.length > 0 || recentVocabulary.length > 0)

  return (
    <>
      <PhoneTop />
      <div className="flex flex-col gap-3.5 tablet:gap-6 desktop:min-h-[calc(100dvh-112px-var(--edge-bottom))]">
        <div
          className={cn(
            'grid flex-1 content-start gap-3.5 tablet:gap-6 desktop:items-start desktop:tall:content-stretch desktop:tall:items-stretch',
            hasSideSheets && 'desktop:grid-cols-[minmax(0,1fr)_380px] min-[1440px]:grid-cols-[minmax(0,1fr)_412px]',
          )}
        >
          {firstCard ? (
            <FirstCard card={firstCard} onShowMeaning={onShowMeaning} snapshot={snapshot} />
          ) : lesson ? (
            <FirstLesson lesson={lesson} onRead={onRead} />
          ) : (
            <FirstUse onAddLesson={onAddLesson} />
          )}

          {hasSideSheets ? (
            <div className="flex min-w-0 flex-col gap-3.5 tablet:gap-6">
              {firstCard && lesson ? <KeepReading lesson={lesson} onRead={onRead} /> : null}
              {!firstCard && !lesson ? <BasicWords /> : null}
              {exercises.length > 0 ? <Exercises exercises={exercises} /> : null}
              {recentVocabulary.length > 0 ? <LastWords exercises={exercises.length} words={recentVocabulary} /> : null}
            </div>
          ) : null}
        </div>
        <StudyCalendar studyDays={studyDays} />
      </div>
    </>
  )
}

/** The largest square of the word. */
const WORD_SIZE = '[--square:77px] tablet:[--square:clamp(77px,min(13vw,24dvh),186px)]'

/** A phone has no menu at the top. */
function PhoneTop() {
  return (
    <div className="mb-4 flex items-center justify-between tablet:hidden">
      <Logo className="h-8 bg-(--paper)" />
      <Today className="text-(--soft)" short />
    </div>
  )
}

/** The large sheet: a line at the top, the content in the middle, one button at the bottom. */
function MainSheet({ action, children, title }: { action: ReactNode; children: ReactNode; title: string }) {
  return (
    <section className="sheet flex min-w-0 flex-col px-5 pb-4 pt-[18px] tablet:px-9 tablet:py-9 desktop:px-14 desktop:py-11">
      <h1 className="text-[17px] tablet:text-[19px]">{title}</h1>
      <div className="my-auto pb-3 pt-3.5 tablet:py-9">{children}</div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 tablet:gap-y-3">{action}</div>
    </section>
  )
}

/** Beside the first card. A phone has the button in the first row, and no row for the words "sentence 7 of 30". */
function KeepReading({ lesson, onRead }: { lesson: LessonToContinue; onRead: (contentItemId: string) => void }) {
  return (
    <section className="sheet px-5 pb-4 pt-3.5 max-tablet:flex max-tablet:flex-wrap max-tablet:items-center max-tablet:gap-x-4 tablet:px-8 tablet:py-7">
      <p className="text-(--soft) max-tablet:flex-1 tablet:mb-1">{lesson.isFinished ? 'Or read' : 'Or keep reading'}</p>
      <LessonPlace isOnToday lesson={lesson} />
      <div className="flex items-center justify-between gap-4 max-tablet:contents tablet:mt-5">
        <Button className="max-tablet:min-h-[46px]" onClick={() => onRead(lesson.contentItemId)}>
          <Play aria-hidden="true" className="size-[15px] fill-current" />
          {lesson.isFinished ? 'Read again' : 'Continue'}
        </Button>
        {lesson.isFinished ? (
          <span className="text-(--soft) max-tablet:order-2 max-tablet:leading-none">finished</span>
        ) : (
          // A screen reader cannot see the squares.
          <span className="text-(--soft) max-tablet:sr-only">
            {`${getPartName(lesson)} ${lesson.sentenceNumber} of ${lesson.sentenceCount}`}
          </span>
        )}
      </div>
    </section>
  )
}

function FirstCard({
  card,
  onShowMeaning,
  snapshot,
}: {
  card: ReviewQueueCard
  onShowMeaning: (reviewCardId: string) => void
  snapshot: HomeDashboardSnapshot
}) {
  const { audioRef, ...sound } = useReviewSentenceAudio(card, false)
  const { lessonTitle, sentenceContext } = card.back
  const cards = Math.min(snapshot.roundSize, snapshot.dueCount)
  const otherCards = snapshot.dueCount - cards
  const minutes = Math.max(1, Math.round(cards * 0.4))
  const open = () => onShowMeaning(card.front.id)

  useReviewKeys({ onOpen: open, onRate: null })

  return (
    <MainSheet
      action={
        <>
          <Button className="max-tablet:w-full" onClick={open} variant="primary">
            Show the meaning
            <KeyHint>space</KeyHint>
          </Button>
          <p className="max-tablet:w-full max-tablet:text-center max-tablet:text-(--soft)">
            {cards} {cards === 1 ? 'card' : 'cards'}, about {minutes} {minutes === 1 ? 'minute' : 'minutes'}
            <span className="max-tablet:hidden">.</span>
            {otherCards > 0 ? (
              <span className="block text-(--soft) max-tablet:hidden">
                {otherCards === 1 ? 'The other one can wait.' : `The other ${otherCards} can wait.`}
              </span>
            ) : null}
          </p>
        </>
      }
      title={describeWelcome(snapshot.studyDays)}
    >
      <h2>
        <PracticeSquares className={WORD_SIZE} size="var(--square)" word={card.front.surface} />
      </h2>
      {sentenceContext ? (
        <div className="mt-2.5 flex items-start gap-px tablet:mt-7 tablet:gap-1">
          <SoundButton
            // On a phone its touch area is higher than the row of the sentence.
            className="-my-1.5 -ml-2.5 tablet:mb-0 tablet:mt-0.5"
            disabled={!sound.canPlay}
            onClick={() => void sound.play()}
          />
          <div className="min-w-0 tablet:pt-1.5">
            <p className="font-ko text-[20px] leading-[1.6] tablet:text-[27px]" lang="ko">
              <SentenceWithWord sentence={sentenceContext} word={card.front.surface} />
            </p>
            {lessonTitle ? (
              <p className="mt-1 text-(--soft) max-tablet:hidden">
                from <KoreanText>{lessonTitle}</KoreanText>
              </p>
            ) : null}
            <SentenceSoundText className="mt-2" sound={sound} />
          </div>
        </div>
      ) : null}
      <audio ref={audioRef} preload="none" />
    </MainSheet>
  )
}

function FirstLesson({ lesson, onRead }: { lesson: LessonToContinue; onRead: (contentItemId: string) => void }) {
  const [widthRef, width] = useFreeWidth<HTMLDivElement>()

  return (
    <MainSheet
      action={
        <>
          <ReadButton lesson={lesson} onClick={() => onRead(lesson.contentItemId)} />
          {lesson.isFinished ? null : (
            <span className="text-(--soft)">
              {lesson.sentenceNumber} of {lesson.sentenceCount}
            </span>
          )}
        </>
      }
      title="No words to review now. Here is your lesson."
    >
      <h2 className="line-clamp-2 font-ko text-[27px] font-bold leading-[1.25] tablet:text-[46px]">
        <KoreanText>{lesson.title}</KoreanText>
      </h2>
      <div className="mt-6 tablet:mt-8" ref={widthRef}>
        <TextSquares sentence={lesson.sentence} width={width} />
        <LessonSquares className="mt-6" isOnToday lesson={lesson} />
      </div>
    </MainSheet>
  )
}

function FirstUse({ onAddLesson }: { onAddLesson: () => void }) {
  return (
    <MainSheet
      action={
        <>
          <Button className="max-tablet:w-full" onClick={onAddLesson} variant="primary">
            <Plus aria-hidden="true" className="size-5" />
            Add your first lesson
          </Button>
          <p className="max-w-[300px]">Sona can write one for you, or you bring your own Korean text.</p>
        </>
      }
      title="Welcome to Sona."
    >
      <PracticeSquares className={WORD_SIZE} size="var(--square)" word="시작" />
      <p className="pen mt-6 text-[60px] tablet:text-[92px]">start</p>
    </MainSheet>
  )
}

interface ExerciseRow {
  title: string
  text: string
  /** One row on a phone. */
  shortText: string
  onStart: () => void
}

const LISTEN_AND_BUILD = {
  title: 'Listen and build',
  text: 'Hear a line, then put its words in order.',
  shortText: 'Hear a line, order its words.',
}
const BUILD_FROM_MEANING = {
  title: 'Build from meaning',
  text: 'See a meaning, then build the line in Korean.',
  shortText: 'See a meaning, build the line.',
}

/** It never says how many lines wait, because none of them does. */
function Exercises({ exercises }: { exercises: ExerciseRow[] }) {
  return (
    <section className="sheet px-5 pb-3.5 pt-[13px] tablet:px-8 tablet:pb-[22px] tablet:pt-5">
      {exercises.map((exercise) => (
        <Exercise {...exercise} key={exercise.title} />
      ))}
    </section>
  )
}

function Exercise({ onStart, shortText, text, title }: ExerciseRow) {
  const titleId = useId()

  return (
    <div className="flex items-center justify-between gap-4 border-(--gridlo) not-first:mt-2.5 not-first:border-t not-first:pt-2.5 tablet:not-first:mt-4 tablet:not-first:pt-4">
      <div className="min-w-0">
        <h2 className="font-ko text-[20px] font-bold leading-[1.3] tablet:text-[22px]" id={titleId}>
          {title}
        </h2>
        <p className="text-(--soft) max-tablet:text-[15px] max-tablet:leading-[1.4] tablet:mt-0.5 tablet:leading-[1.4]">
          <span className="tablet:hidden">{shortText}</span>
          <span className="max-tablet:hidden">{text}</span>
        </p>
      </div>
      <Button aria-describedby={titleId} className="min-h-[46px] tablet:px-[22px]" onClick={onStart}>
        Start
      </Button>
    </div>
  )
}

/** Next to the exercises a wide window has fewer of them, so the sheets still fit. */
function LastWords({ exercises, words }: { exercises: number; words: RecentVocabularyItem[] }) {
  return (
    <section className="sheet px-5 py-6 max-tablet:hidden tablet:px-8 tablet:py-7 desktop:flex-1">
      <h2 className="mb-1.5 text-(--soft)">Words you saved last</h2>
      <ul>
        {words.map(({ language, meaning, reviewCardId, surface }) => (
          <li
            className={cn(
              'flex items-baseline justify-between gap-6 border-b border-(--gridlo) py-2.5',
              exercises > 0 && 'desktop:nth-[n+4]:hidden',
              exercises > 1 && 'desktop:[@media(max-height:959px)]:nth-[n+3]:hidden',
            )}
            key={reviewCardId}
          >
            <span className="shrink-0 font-ko text-[20px] font-bold" lang="ko">
              {surface}
            </span>
            <span className="min-w-0 truncate text-(--soft)" lang={meaning ? langOf(language) : undefined} title={meaning ?? undefined}>
              {meaning ? <KoreanText>{meaning}</KoreanText> : 'No meaning yet.'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function describeWelcome({ last, thisMonth, today }: StudyDays): string {
  if (thisMonth.includes(today)) {
    return 'Here is your next card.'
  }
  if (!last) {
    return 'Here is your first card.'
  }

  const daysAgo = (Date.parse(today) - Date.parse(last)) / 86_400_000
  return daysAgo === 1 ? 'Here is your next card.' : 'Welcome back. Here is your first card.'
}
