'use client'

import type { ReactNode, RefObject } from 'react'

import type { ReviewQueueCard } from '@sona/domain/content'

import { useFreeWidth } from '../../lib/use-free-width'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { KoreanText } from '../ui/korean-text'
import { PracticeSquares } from '../ui/practice-squares'
import { SoundButton } from '../ui/sound-button'
import { TextSquares } from '../ui/text-squares'
import { SentenceSoundText, type SentenceSound } from './sentence-sound-text'

interface ReviewCardBackProps {
  answerRef: RefObject<HTMLParagraphElement | null>
  card: ReviewQueueCard
  /** Edit card. It stands in the place of the explanation. */
  form: ReactNode
  isBusy: boolean
  onEdit: () => void
  sound: SentenceSound
}

export function ReviewCardBack({ answerRef, card, form, isBusy, onEdit, sound }: ReviewCardBackProps) {
  const { grammarDetails, grammarPattern, lessonTitle, meaning, romanization, sentenceContext, sentenceTranslation } =
    card.back
  const [widthRef, width] = useFreeWidth<HTMLDivElement>()

  return (
    <div className="grid content-start gap-x-14 gap-y-7 px-4 py-6 tablet:px-11 tablet:py-9 desktop:min-h-full desktop:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] desktop:content-stretch desktop:px-16 desktop:py-[52px]">
      {/* On a phone, the form has the page for itself. */}
      <div className={cn('min-w-0', form && 'max-tablet:hidden')}>
        <h2>
          <PracticeSquares size="clamp(77px, min(13vw, 21dvh), 168px)" word={card.front.surface} />
        </h2>

        <div className="fade-in mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-1 tablet:mt-7">
          {meaning ? (
            <p className={cn('pen outline-none', getMeaningSize(meaning))} ref={answerRef} tabIndex={-1}>
              {meaning}
            </p>
          ) : (
            <>
              <p className="text-[19px] text-(--soft) outline-none" ref={answerRef} tabIndex={-1}>
                No meaning yet.
              </p>
              {form ? null : (
                <Button aria-label="Edit card, add a meaning" disabled={isBusy} onClick={onEdit}>
                  Edit card
                </Button>
              )}
            </>
          )}
          {romanization ? <p className="text-(--soft) tablet:text-[18px]">{romanization}</p> : null}
        </div>

        <div className="mt-6 tablet:mt-9" ref={widthRef}>
          {sentenceContext ? (
            <>
              <TextSquares sentence={sentenceContext} width={width} word={card.front.surface} />
              <div className="mt-3 flex items-start gap-1.5">
                <SoundButton className="-ml-2.5" disabled={!sound.canPlay} onClick={() => void sound.play()} />
                {sentenceTranslation ? (
                  <p className="pt-2.5 tablet:pt-1.5 tablet:text-[21px]">{sentenceTranslation}</p>
                ) : null}
              </div>
              <SentenceSoundText sound={sound} />
            </>
          ) : null}
        </div>
      </div>

      <div
        className={cn(
          'min-w-0 border-(--gridlo) desktop:border-l desktop:border-t-0 desktop:pl-11 desktop:pt-0',
          (form || grammarPattern || grammarDetails || lessonTitle) && 'tablet:border-t tablet:pt-7',
          !form && 'max-tablet:border-t max-tablet:pt-6',
        )}
      >
        {form ?? (
          <>
            {grammarPattern || grammarDetails ? (
              <div className="mb-7 border-b border-(--gridlo) pb-6">
                {grammarPattern ? (
                  <>
                    <p className="text-(--soft)">Pattern</p>
                    <p className="mt-1 text-[18px] font-semibold tablet:text-[20px]">
                      <KoreanText>{grammarPattern}</KoreanText>
                    </p>
                  </>
                ) : null}
                {grammarDetails ? (
                  <p className="mt-4 leading-[1.7] first:mt-0 tablet:text-[17px]">
                    <KoreanText>{grammarDetails}</KoreanText>
                  </p>
                ) : null}
              </div>
            ) : null}
            {lessonTitle ? (
              <>
                <p className="text-(--soft)">Saved while reading</p>
                <p className="mt-0.5 line-clamp-2 font-ko font-bold">
                  <KoreanText>{lessonTitle}</KoreanText>
                </p>
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

function getMeaningSize(meaning: string): string {
  if (meaning.length > 28) {
    return 'text-[34px] tablet:text-[52px]'
  }

  return meaning.length > 14 ? 'text-[44px] tablet:text-[64px]' : 'text-[56px] tablet:text-[84px]'
}
