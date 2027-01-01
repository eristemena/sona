'use client'

import { Play, Plus } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

import type { HomeDashboardSnapshot, LessonToContinue, WaitingRound } from '@sona/domain/content/home-dashboard'
import { hasKorean } from '@sona/domain/content/korean-text'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'
import type { ReviewQueueCard } from '@sona/domain/content/review-card'

import { findCardMark } from '../../lib/card-mark'
import { getPartName } from '../../lib/content-library-filters'
import { useReviewKeys } from '../../lib/use-review-keys'
import { useReviewSentenceAudio } from '../../lib/use-review-sentence-audio'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { KeyHint } from '../ui/key-hint'
import { KoreanText } from '../ui/korean-text'
import { langOf } from '../ui/meaning-text'
import { PracticeSquares } from '../ui/practice-squares'
import { LineSquares } from '../ui/progress-squares'
import { SoundButton } from '../ui/sound-button'
import { LessonSquares } from './lesson-place'
import { SentenceSoundText } from './sentence-sound-text'
import { SentenceWithWord } from './sentence-with-word'

export interface TodayActions {
  onAddLesson: () => void
  /** Opens "Build from meaning". */
  onBuild: () => void
  /** Opens "Listen and build". */
  onListen: () => void
  onRead: (contentItemId: string) => void
  /** Opens the round of cards with the answer of this card. */
  onShowMeaning: (reviewCardId: string) => void
}

/** All practice of today, in its order. From 1200 px the three sheets stand side by side. */
export function TodaySheets({
  actions,
  isAfterLesson,
  snapshot,
}: {
  actions: TodayActions
  /** The learner comes back from a lesson. */
  isAfterLesson: boolean
  snapshot: HomeDashboardSnapshot
}) {
  const { firstCard, lesson } = snapshot

  return (
    // Without its own signs, Safari does not read a list as a list.
    <ol className="grid gap-3.5 tablet:mb-6 tablet:gap-6 desktop:flex-1 desktop:grid-cols-3" role="list">
      {firstCard ? (
        <CardSheet card={firstCard} onShowMeaning={actions.onShowMeaning} snapshot={snapshot} />
      ) : (
        <Sheet number={1} title="Cards">
          <Nothing>No words to review now.</Nothing>
        </Sheet>
      )}
      {lesson ? (
        <LessonSheet hasFocus={isAfterLesson} isMain={!firstCard} lesson={lesson} onRead={actions.onRead} />
      ) : (
        <Sheet
          action={
            <Button className={SMALL_BUTTON} onClick={actions.onAddLesson}>
              <Plus aria-hidden="true" className="size-5" />
              Add a lesson
            </Button>
          }
          number={2}
          title="Lesson"
        >
          <Nothing>No lesson yet.</Nothing>
        </Sheet>
      )}
      <ExercisesSheet onBuild={actions.onBuild} onListen={actions.onListen} snapshot={snapshot} />
    </ol>
  )
}

/** In the first row of its sheet, and from 1200 px as wide as the sheet. */
const SMALL_BUTTON =
  'max-desktop:min-h-[46px] max-tablet:px-4 tablet:px-5 max-tablet:text-[16px] desktop:min-h-[54px] desktop:w-full desktop:text-[17px]'

/**
 * Below 1200 px its parts stand in rows: the title with the button, and then everything else. So the button comes
 * before the content there. From 1200 px it is one column, with the button at the bottom.
 */
function Sheet({
  action,
  children,
  className,
  note,
  number,
  title,
}: {
  action?: ReactNode
  children: ReactNode
  className?: string
  /** The small text. It has its own place in the rows. */
  note?: ReactNode
  number: number
  title: string
}) {
  return (
    <li
      className={cn(
        'sheet flex min-w-0 flex-wrap items-center gap-x-2 px-5 pb-4 pt-3.5 tablet:gap-x-6 tablet:px-9 tablet:pb-7 tablet:pt-[26px]',
        'desktop:flex-col desktop:flex-nowrap desktop:items-stretch desktop:px-7 desktop:py-7 min-[1440px]:px-9 min-[1440px]:[@media(min-height:800px)]:py-8',
        className,
      )}
    >
      <div className="flex flex-1 items-center gap-2 tablet:min-h-[46px] tablet:gap-3.5 desktop:min-h-0 desktop:flex-none desktop:gap-4">
        <span className="pen grid h-[34px] w-[19px] shrink-0 items-center text-[39px] tablet:h-[42px] tablet:w-[23px] tablet:text-[48px] desktop:h-12 desktop:w-[26px] desktop:text-[55px]">
          {number}
        </span>
        <h2 className="font-ko text-[20px] font-bold leading-[1.3] tablet:text-[27px] desktop:text-[32px]">{title}</h2>
      </div>
      {children}
      {action ? (
        // The three buttons stand on one line, also without a small text.
        <div className="contents desktop:block desktop:min-h-[116px] desktop:shrink-0">
          {action}
          {note}
        </div>
      ) : null}
    </li>
  )
}

/** The rows after the first one, and from 1200 px the middle of the sheet. */
function Content({ children }: { children: ReactNode }) {
  return <div className="contents desktop:my-auto desktop:block desktop:py-5">{children}</div>
}

function Nothing({ children }: { children: ReactNode }) {
  return (
    <Content>
      <p className="order-1 mt-1.5 w-full tablet:text-[19px] desktop:mt-0 desktop:font-ko desktop:text-[27px] desktop:font-bold desktop:leading-[1.35]">
        {children}
      </p>
    </Content>
  )
}

function CardSheet({
  card,
  onShowMeaning,
  snapshot,
}: {
  card: ReviewQueueCard
  onShowMeaning: (reviewCardId: string) => void
  snapshot: HomeDashboardSnapshot
}) {
  const { audioRef, ...sound } = useReviewSentenceAudio(card, false)
  const { sentenceContext } = card.back
  const cards = Math.min(snapshot.roundSize, snapshot.dueCount)
  const otherCards = snapshot.dueCount - cards
  const minutes = Math.max(1, Math.round(cards * 0.4))
  const open = () => onShowMeaning(card.front.id)

  useReviewKeys({ onOpen: open, onRate: null })

  return (
    <Sheet
      action={
        <Button
          className="max-tablet:min-h-[46px] max-tablet:px-4 max-tablet:text-[16px] max-[349px]:px-3 max-[349px]:text-[15px] desktop:w-full"
          onClick={open}
          variant="primary"
        >
          Show the meaning
          <KeyHint>space</KeyHint>
        </Button>
      }
      note={
        <p className="order-1 text-(--soft) max-tablet:mt-1 max-tablet:w-full tablet:ml-auto tablet:self-end desktop:ml-0 desktop:mt-3">
          {cards} {cards === 1 ? 'card' : 'cards'}, about {minutes} {minutes === 1 ? 'minute' : 'minutes'}
          <span className="max-desktop:hidden">.</span>
          {otherCards > 0 ? (
            <span className="block max-desktop:hidden">
              {otherCards === 1 ? 'The other one can wait.' : `The other ${otherCards} can wait.`}
            </span>
          ) : null}
        </p>
      }
      number={1}
      title="Cards"
    >
      <Content>
        <h3 className="order-1 mb-2 mt-3 w-full tablet:my-[18px] desktop:mb-[22px] desktop:mt-0">
          <PracticeSquares
            className="[--square:70px] tablet:[--square:96px] desktop:[--square:90px]"
            size="var(--square)"
            word={card.front.surface}
          />
        </h3>
        {sentenceContext ? (
          <div className="order-1 flex min-w-0 items-start gap-px max-tablet:w-full tablet:flex-1 tablet:gap-0.5 desktop:gap-0">
            <SoundButton
              // Its touch area is higher than the row of the sentence.
              className="-my-1.5 -ml-2.5 tablet:-my-[3px] desktop:-my-1"
              disabled={!sound.canPlay}
              onClick={() => void sound.play()}
            />
            <div className="min-w-0">
              <p
                className="font-ko text-[20px] leading-[1.6] max-tablet:line-clamp-2 tablet:text-[24px] desktop:text-[22px]"
                lang="ko"
              >
                <SentenceWithWord mark={findCardMark(card)} sentence={sentenceContext} />
              </p>
              <SentenceSoundText className="mt-2" sound={sound} />
            </div>
          </div>
        ) : null}
        <audio ref={audioRef} preload="none" />
      </Content>
    </Sheet>
  )
}

function LessonSheet({
  hasFocus,
  isMain,
  lesson,
  onRead,
}: {
  /** Its button gets the focus once, when nothing else has it. */
  hasFocus: boolean
  /** No card is due. */
  isMain: boolean
  lesson: LessonToContinue
  onRead: (contentItemId: string) => void
}) {
  const titleId = useId()
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (hasFocus && document.activeElement === document.body) {
      // Today starts at its top.
      buttonRef.current?.focus({ preventScroll: true })
    }
  }, [hasFocus])

  return (
    <Sheet
      action={
        <Button
          aria-describedby={titleId}
          className={SMALL_BUTTON}
          onClick={() => onRead(lesson.contentItemId)}
          ref={buttonRef}
          variant={isMain ? 'primary' : 'secondary'}
        >
          <Play aria-hidden="true" className="size-[15px] fill-current desktop:size-4" />
          {lesson.isFinished ? 'Read again' : 'Continue'}
        </Button>
      }
      note={
        lesson.isFinished ? (
          <p className="order-1 leading-none text-(--soft) desktop:mt-3 desktop:leading-normal">finished</p>
        ) : (
          // A screen reader cannot see the squares.
          <p className="order-1 text-(--soft) max-tablet:sr-only desktop:mt-3">
            {`${getPartName(lesson)} ${lesson.sentenceNumber} of ${lesson.sentenceCount}`}
          </p>
        )
      }
      number={2}
      title="Lesson"
    >
      <Content>
        <h3
          // Not a clamp of one row on a phone: that one ends at a word, and leaves half of the row empty.
          className="order-1 mt-1 line-clamp-2 w-full font-ko text-[17px] font-bold leading-[1.3] max-tablet:block max-tablet:truncate tablet:mt-2.5 tablet:text-[22px] desktop:mt-0 desktop:text-[27px]"
          id={titleId}
        >
          <KoreanText>{lesson.title}</KoreanText>
        </h3>
        <p
          className="order-1 mb-3 mt-1.5 line-clamp-2 w-full font-ko text-[17px] leading-[1.55] tablet:mb-3.5 tablet:mt-1 tablet:line-clamp-3 tablet:text-[20px] tablet:leading-[1.65] desktop:mb-6 desktop:mt-4 desktop:text-[22px] desktop:leading-[1.7]"
          lang={hasKorean(lesson.sentence) ? 'ko' : undefined}
        >
          {lesson.sentence}
        </p>
        <LessonSquares className="order-1 min-w-0 flex-1" isOnToday lesson={lesson} />
      </Content>
    </Sheet>
  )
}

interface ExerciseTexts {
  title: string
  text: string
  /** One row, also on a phone. */
  shortText: string
  /** Without a line. */
  first: string
  /** What the learner works with, and the same word in the red pen. */
  korean: string
  meanings: Record<MeaningLanguage, string>
}

const LISTEN_AND_BUILD: ExerciseTexts = {
  title: 'Listen and build',
  text: 'Hear a line, then put its words in order.',
  shortText: 'Hear a line, order its words.',
  first: 'Play a lesson first. Its lines come here.',
  korean: '소리',
  meanings: { en: 'sound', id: 'bunyi' },
}
const BUILD_FROM_MEANING: ExerciseTexts = {
  title: 'Build from meaning',
  text: 'See a meaning, then build the line in Korean.',
  shortText: 'See a meaning, build the line.',
  first: 'Play a lesson and open its meanings first. Its lines come here.',
  korean: '의미',
  meanings: { en: 'meaning', id: 'arti' },
}

function ExercisesSheet({
  onBuild,
  onListen,
  snapshot,
}: Pick<TodayActions, 'onBuild' | 'onListen'> & { snapshot: HomeDashboardSnapshot }) {
  const { hasLinesToBuild, hasMeaningsToBuild, language, waitingListenRound = null, waitingRound = null } = snapshot

  return (
    <Sheet className="max-tablet:pb-3.5" number={3} title="Exercises">
      <div className="order-1 mt-2 grid w-full tablet:mt-3.5 tablet:gap-7 tablet:max-desktop:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] desktop:mt-[26px] desktop:flex desktop:flex-1 desktop:flex-col desktop:justify-between desktop:gap-2.5">
        <Exercise
          hasLines={hasLinesToBuild}
          language={language}
          onStart={onListen}
          texts={LISTEN_AND_BUILD}
          waitingRound={waitingListenRound}
        />
        <i className="block bg-(--gridlo) max-tablet:my-2.5 max-tablet:h-px desktop:h-px" />
        <Exercise
          hasLines={hasMeaningsToBuild}
          language={language}
          onStart={onBuild}
          texts={BUILD_FROM_MEANING}
          waitingRound={waitingRound}
        />
      </div>
    </Sheet>
  )
}

/** It never says how many lines there are, because none of them waits. Only a round can wait. */
function Exercise({
  hasLines,
  language,
  onStart,
  texts,
  waitingRound = null,
}: {
  hasLines: boolean
  /** Of the meanings. A server from before does not know it here. */
  language: MeaningLanguage | undefined
  onStart: () => void
  texts: ExerciseTexts
  waitingRound?: WaitingRound | null
}) {
  const id = useId()
  // The open round goes on, also when no line is there for a new one.
  const canStart = hasLines || waitingRound !== null
  const hasStatus = !canStart || waitingRound !== null

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center tablet:grid-cols-[auto_minmax(0,1fr)] tablet:content-start">
      <div
        aria-hidden="true"
        className="col-span-2 mb-3.5 hidden items-center gap-3.5 [--square:64px] tablet:flex max-[767px]:gap-2.5 max-[767px]:[--square:52px]"
      >
        <PracticeSquares
          className="w-[calc(var(--square)*2)] shrink-0"
          size="var(--square)"
          word={canStart ? texts.korean : '  '}
        />
        {canStart && language ? (
          <span className="pen whitespace-nowrap text-[44px] max-[767px]:text-[36px]" lang={langOf(language)}>
            {texts.meanings[language]}
          </span>
        ) : null}
      </div>
      <h3
        className="font-ko text-[17px] font-bold leading-[1.35] max-tablet:col-start-1 max-tablet:row-start-1 tablet:col-span-2 tablet:text-[24px] tablet:leading-[1.3]"
        id={id}
      >
        {texts.title}
      </h3>
      <p
        className={cn(
          'text-[15px] leading-[1.4] text-(--soft) max-tablet:col-start-1 max-tablet:row-start-2 tablet:col-span-2 tablet:text-[16px] tablet:leading-normal',
          // A phone has room for one of the two texts.
          hasStatus && 'max-tablet:hidden',
        )}
      >
        <span className="desktop:hidden">{texts.shortText}</span>
        <span className="max-desktop:hidden">{texts.text}</span>
      </p>
      {canStart ? (
        <Button
          aria-describedby={waitingRound ? `${id} ${id}-status` : id}
          className="min-h-[46px] max-tablet:col-start-2 max-tablet:row-span-2 max-tablet:row-start-1 max-tablet:ml-3 max-tablet:px-4 tablet:mt-3.5 tablet:px-5"
          onClick={onStart}
        >
          {waitingRound ? 'Continue' : 'Start'}
        </Button>
      ) : null}
      {hasStatus ? (
        <p
          className={cn(
            'text-[15px] leading-[1.4] text-(--soft) max-tablet:col-start-1 max-tablet:row-start-2 tablet:mt-3.5 tablet:flex tablet:min-h-[46px] tablet:items-center tablet:gap-3 max-[819px]:gap-2 tablet:text-[16px] tablet:leading-normal',
            canStart ? 'tablet:whitespace-nowrap tablet:pl-5 tablet:max-[819px]:pl-3' : 'tablet:col-span-2 tablet:text-(--ink)',
          )}
          id={`${id}-status`}
        >
          {waitingRound ? (
            <>
              <LineSquares className="max-[767px]:hidden" done={waitingRound.line - 1} total={waitingRound.lineCount} />
              line {waitingRound.line} of {waitingRound.lineCount}
            </>
          ) : (
            texts.first
          )}
        </p>
      ) : null}
    </div>
  )
}
