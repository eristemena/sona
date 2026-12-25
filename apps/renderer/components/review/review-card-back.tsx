'use client'

import { Volume2 } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'

import type { ReviewQueueCard } from '@sona/domain/content'

import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ErrorMessage } from '../ui/error-message'
import { RedCircle } from '../ui/red-circle'

interface ReviewCardBackProps {
  answerRef: RefObject<HTMLDivElement | null>
  audioFailure: string | null
  canReplaySentenceAudio: boolean
  card: ReviewQueueCard
  isBusy: boolean
  isMarkingKnown: boolean
  onEdit: () => void
  onMarkKnown: () => Promise<void>
  onReplaySentenceAudio: () => Promise<void>
}

export function ReviewCardBack({
  answerRef,
  audioFailure,
  canReplaySentenceAudio,
  card,
  isBusy,
  isMarkingKnown,
  onEdit,
  onMarkKnown,
  onReplaySentenceAudio,
}: ReviewCardBackProps) {
  const { grammarDetails, grammarPattern, meaning, romanization, sentenceContext, sentenceTranslation } = card.back

  return (
    <div className="fade-in mt-4 outline-none" ref={answerRef} tabIndex={-1}>
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {meaning ? (
          <p className={cn('pen', getMeaningSize(meaning))}>{meaning}</p>
        ) : (
          <p className="text-(--soft)">No meaning yet.</p>
        )}
        {romanization ? <p className="text-(--soft)">{romanization}</p> : null}
      </div>

      {grammarPattern || grammarDetails ? (
        <div className="mt-6 border-t border-(--gridlo) pt-5">
          {grammarPattern ? (
            <>
              <p className="text-(--soft)">Pattern</p>
              <p className="text-[17px] font-semibold">{grammarPattern}</p>
            </>
          ) : null}
          {grammarDetails ? <p className="mt-2 max-w-[680px]">{grammarDetails}</p> : null}
        </div>
      ) : null}

      {sentenceContext ? (
        <div className="mt-6 border-t border-(--gridlo) pt-5">
          <p className="text-(--soft)">Saved while reading</p>
          <p className="mt-2 font-ko text-[22px] leading-[1.75] tablet:text-[27px]" lang="ko">
            <SentenceWithWord sentence={sentenceContext} word={card.front.surface} />
          </p>
          <div className="mt-2 flex items-center gap-2">
            <button
              aria-label="Replay sentence audio"
              className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-[3px] text-(--red) enabled:hover:bg-(--gridlo) disabled:opacity-45"
              disabled={!canReplaySentenceAudio}
              onClick={() => void onReplaySentenceAudio()}
              type="button"
            >
              <Volume2 aria-hidden="true" className="size-[22px]" />
            </button>
            {sentenceTranslation ? <p>{sentenceTranslation}</p> : null}
          </div>
          {audioFailure ? (
            <ErrorMessage className="mt-2" help="You can still review.">
              {audioFailure}
            </ErrorMessage>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          disabled={isBusy && !isMarkingKnown}
          onClick={() => void onMarkKnown()}
          working={isMarkingKnown && 'Saving...'}
        >
          I know this word
        </Button>
        <Button disabled={isBusy} onClick={onEdit}>
          Edit card
        </Button>
      </div>
    </div>
  )
}

function SentenceWithWord({ sentence, word }: { sentence: string; word: string }): ReactNode {
  const start = sentence.indexOf(word)
  if (start === -1 || word === sentence.trim()) {
    return sentence
  }

  return (
    <>
      {sentence.slice(0, start)}
      <span className="relative inline-block">
        {word}
        <RedCircle />
      </span>
      {sentence.slice(start + word.length)}
    </>
  )
}

function getMeaningSize(meaning: string): string {
  if (meaning.length > 28) {
    return 'text-[38px] tablet:text-[52px]'
  }

  return meaning.length > 14 ? 'text-[48px] tablet:text-[64px]' : 'text-[64px] tablet:text-[92px]'
}
