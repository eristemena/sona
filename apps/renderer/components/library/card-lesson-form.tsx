'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'

import {
  CARD_LESSON_SENTENCES,
  FEWEST_CARD_WORDS,
  MOST_CARD_WORDS,
  type CardWord,
  type CardWordChoice,
} from '@sona/domain/content/card-lesson'

import { go, leaveForLibrary, REVIEW } from '../../lib/address'
import { closeCardLesson, useCardLesson } from '../../lib/use-card-lesson'
import { cn } from '../../lib/utils'
import { explainError } from '../../lib/web-api'
import { Button } from '../ui/button'
import { ErrorMessage, LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { MeaningText } from '../ui/meaning-text'
import { PracticeSquares } from '../ui/practice-squares'
import { RATING_NAMES, RatingMark } from '../ui/rating-mark'

const EVERY_MS = 2000

/** "From your cards": the words, and one button. Sona chooses the words, the level and the name. */
export function CardLessonForm({ onReady }: { onReady: (contentItemId: string) => void }) {
  const [choice, setChoice] = useState<CardWordChoice | null>(null)
  const [loadFailure, setLoadFailure] = useState<string | null>(null)
  const [startFailure, setStartFailure] = useState<string | null>(null)
  const [isStarting, setIsStarting] = useState(false)
  const [state, setState] = useCardLesson(EVERY_MS)
  const isMaking = state?.status === 'making'

  const load = useCallback(async () => {
    setLoadFailure(null)
    try {
      setChoice(await window.sona.content.getCardWords('chosen'))
    } catch (error) {
      setLoadFailure(explainError(error, 'Your words could not be loaded.'))
    }
  }, [])
  useEffect(() => void load(), [load])

  // Only a lesson that got ready while the page was open. The state also keeps the one of last time.
  const wasMaking = useRef(false)
  useEffect(() => {
    if (state?.status === 'ready' && wasMaking.current) {
      onReady(state.contentItemId)
    }
    wasMaking.current = state?.status === 'making'
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  // The reason was read here, so the Library does not say it again.
  const hasFailed = useRef(false)
  useEffect(() => {
    hasFailed.current = state?.status === 'failed'
  }, [state])
  useEffect(
    () => () => {
      if (hasFailed.current) {
        closeCardLesson()
      }
    },
    [],
  )

  async function start({ language, words }: CardWordChoice) {
    setIsStarting(true)
    setStartFailure(null)
    try {
      const reviewCardIds = words.map(({ reviewCardId }) => reviewCardId)
      setState(await window.sona.content.startCardLesson({ reviewCardIds, language }))
    } catch (error) {
      setStartFailure(explainError(error, 'Sona could not make the sentences right now.'))
    }
    setIsStarting(false)
  }

  if (loadFailure) {
    return <LoadError message={loadFailure} onRetry={() => void load()} />
  }
  if (!choice) {
    return <Loading className="min-h-[300px]" />
  }

  const { nextRoundSize, words } = choice
  if (words.length < FEWEST_CARD_WORDS && !isMaking) {
    return <TooFewWords nextRoundSize={nextRoundSize} wordCount={words.length} />
  }

  const isWorking = isMaking || isStarting
  const error = isWorking ? null : startFailure ? (
    <ErrorMessage className="text-[17px]">{startFailure}</ErrorMessage>
  ) : state?.status === 'failed' ? (
    <ErrorMessage
      className="text-[17px]"
      help={
        state.canTryAgainNow ? 'The lesson was not saved. Try again.' : 'The lesson was not saved. Your words stay here.'
      }
    >
      {state.message}
    </ErrorMessage>
  ) : null

  return (
    <div className="flex flex-1 flex-col">
      <h2 className="text-[17px] font-semibold">The words you reviewed last</h2>
      <p className="mt-1 text-(--soft) max-tablet:hidden">Hard ones come first.</p>
      <ul className="mt-2.5 tablet:mt-[22px] tablet:grid tablet:grid-cols-2 tablet:gap-x-10 tablet:gap-y-[22px] desktop:mt-[26px] desktop:gap-y-[26px]">
        {words.map((word) => (
          <Word key={word.reviewCardId} word={word} />
        ))}
      </ul>

      <div className="max-tablet:mt-auto">
        <p
          className={cn(
            'border-(--gridlo) max-tablet:pt-4 tablet:mt-7 tablet:border-t tablet:pt-[22px] tablet:text-[17px] desktop:mt-9 desktop:pt-[26px]',
            // A phone has no place for both.
            error && 'max-tablet:hidden',
          )}
        >
          Sona writes {CARD_LESSON_SENTENCES} easy sentences with these{' '}
          {words.length < MOST_CARD_WORDS ? `${words.length} ` : ''}words, for your level{' '}
          <span className="font-ko font-bold" lang="ko">
            초급
          </span>
          .
        </p>
        <div className="mt-3.5 tablet:mt-[26px] desktop:mt-9">
          {error ? <div className="mb-3 tablet:mb-[18px]">{error}</div> : null}
          <div className="gap-6 tablet:flex tablet:items-center">
            <Button
              className="max-tablet:w-full"
              onClick={() => void start(choice)}
              variant="primary"
              working={isWorking && `Making ${CARD_LESSON_SENTENCES} sentences...`}
            >
              Make {CARD_LESSON_SENTENCES} sentences
            </Button>
            <p
              className="min-w-0 text-(--soft) max-tablet:mt-2 max-tablet:text-center max-tablet:text-[15px]"
              role="status"
            >
              {isWorking
                ? 'This can take up to 2 minutes. You can leave this page. The lesson then waits in your Library.'
                : error
                  ? null
                  : 'Your review dates stay the same.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Word({ word: { language, lastRating, meaning, word } }: { word: CardWord }) {
  // The mark stands beside the last square. A long word gets smaller squares, so it stays in one row.
  const style = { width: `calc(${[...word].length} * (var(--square) - 1px) + 1px)` } as CSSProperties

  return (
    <li className="min-w-0 border-(--gridlo) [--square:31px] max-tablet:flex max-tablet:items-center max-tablet:justify-between max-tablet:gap-3 max-tablet:border-t max-tablet:pb-1.5 max-tablet:pt-[7px] tablet:[--square:46px] desktop:[--square:48px]">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3.5">
          <div className="min-w-0" style={style}>
            <PracticeSquares hasHelpLines={false} size="var(--square)" word={word} />
          </div>
          <Rating className="max-tablet:hidden" rating={lastRating} />
        </div>
        {meaning ? (
          <p className="pen mt-1 text-[24px] tablet:mt-[7px] tablet:text-[34px] desktop:text-[36px]">
            <MeaningText language={language}>{meaning}</MeaningText>
          </p>
        ) : (
          <p className="mt-1 text-(--soft) tablet:mt-[7px]">No meaning yet.</p>
        )}
      </div>
      <Rating className="tablet:hidden" rating={lastRating} />
    </li>
  )
}

function Rating({ className, rating }: { className: string; rating: CardWord['lastRating'] }) {
  return (
    <span className={cn('shrink-0', className)}>
      <span className="sr-only">{RATING_NAMES[rating]}</span>
      <RatingMark className="size-[26px] tablet:size-[30px]" rating={rating} />
    </span>
  )
}

function TooFewWords({ nextRoundSize, wordCount }: { nextRoundSize: number; wordCount: number }) {
  const canReview = nextRoundSize > 0

  return (
    <div>
      <h2 className="font-ko text-[24px] font-bold leading-[1.3] tablet:text-[32px]">
        {canReview ? 'Review some words first.' : 'Save some words first.'}
      </h2>
      <p className="mb-[26px] mt-2 text-[17px] text-(--soft)">
        This lesson needs {FEWEST_CARD_WORDS} words that you reviewed. You have {wordCount}.
      </p>
      <Button
        className="max-tablet:w-full"
        onClick={() => (canReview ? go(REVIEW) : leaveForLibrary())}
        variant="primary"
      >
        {canReview ? `Review ${nextRoundSize} ${nextRoundSize === 1 ? 'word' : 'words'}` : 'Open the Library'}
      </Button>
    </div>
  )
}
