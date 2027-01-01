'use client'

import type { ReviewQueueCard } from '@sona/domain/content'

import { findCardMark } from '../../lib/card-mark'
import { useFreeWidth } from '../../lib/use-free-width'
import { KoreanText } from '../ui/korean-text'
import { PracticeSquares } from '../ui/practice-squares'
import { SoundButton } from '../ui/sound-button'
import { TextSquares } from '../ui/text-squares'
import type { SentenceSound } from './sentence-sound-text'
import { SentenceSoundText } from './sentence-sound-text'

/** The word and where it was met. No meaning and no Latin letters. */
export function ReviewCardFront({ card, sound }: { card: ReviewQueueCard; sound: SentenceSound }) {
  const { lessonTitle, sentenceContext } = card.back
  const [widthRef, width] = useFreeWidth<HTMLDivElement>()

  return (
    <div className="m-auto flex w-full flex-col items-center gap-8 px-4 py-6 tablet:gap-10 tablet:px-20">
      <h2 className="w-full">
        <PracticeSquares
          className="justify-center"
          size="clamp(77px, min(16vw, 26dvh), 212px)"
          word={card.front.surface}
        />
      </h2>

      <div className="flex w-full flex-col items-center" ref={widthRef}>
        {sentenceContext ? (
          <>
            <div className="relative flex flex-col items-center">
              <TextSquares mark={findCardMark(card)} sentence={sentenceContext} width={width} />
              <SoundButton
                className="mt-1 tablet:absolute tablet:right-full tablet:top-1/2 tablet:mr-4 tablet:mt-0 tablet:-translate-y-1/2"
                disabled={!sound.canPlay}
                onClick={() => void sound.play()}
              />
            </div>
            <SentenceSoundText className="mt-3" sound={sound} />
          </>
        ) : null}
        {lessonTitle ? (
          <p className="mt-2 max-w-[640px] text-center text-(--soft) tablet:mt-4 tablet:text-[17px]">
            You met it in <KoreanText>{lessonTitle}</KoreanText>
          </p>
        ) : null}
      </div>
    </div>
  )
}
