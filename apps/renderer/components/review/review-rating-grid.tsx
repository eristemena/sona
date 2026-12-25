'use client'

import type { ReviewRating } from '@sona/domain/content'

import { KeyHint } from '../ui/key-hint'
import { RatingMark } from '../ui/rating-mark'

const RATING_BUTTONS: Array<{ rating: ReviewRating; labelKo: string; labelEn: string }> = [
  { rating: 'again', labelKo: '다시', labelEn: 'Again' },
  { rating: 'hard', labelKo: '어려움', labelEn: 'Hard' },
  { rating: 'good', labelKo: '좋음', labelEn: 'Good' },
  { rating: 'easy', labelKo: '쉬움', labelEn: 'Easy' },
]

interface ReviewRatingGridProps {
  disabled?: boolean
  onRate: (rating: ReviewRating) => void
}

export function ReviewRatingGrid({ disabled = false, onRate }: ReviewRatingGridProps) {
  return (
    // The marks stay in view below a long card, but not when the window is very low.
    <div
      aria-label="Recall rating"
      className="grid grid-cols-4 gap-2 bg-(--desk) -mt-5 pb-3 pt-5 tablet:gap-4 [@media(min-height:600px)]:sticky [@media(min-height:600px)]:bottom-0"
      role="group"
    >
      {RATING_BUTTONS.map(({ rating, labelKo, labelEn }, index) => (
        <button
          aria-label={`${labelEn} ${labelKo}`}
          className="sheet relative flex min-h-[112px] flex-col items-center justify-center gap-x-6 gap-y-2 rounded-[3px] enabled:hover:bg-(--gridlo) disabled:text-(--ink)/45 disabled:[&_svg]:opacity-45 tablet:min-h-[116px] desktop:flex-row"
          disabled={disabled}
          key={rating}
          onClick={() => onRate(rating)}
          type="button"
        >
          <RatingMark rating={rating} />
          <span className="text-center leading-tight desktop:text-left">
            <span className="block font-ko text-[18px] font-bold tablet:text-[24px]" lang="ko">
              {labelKo}
            </span>
            <span className="block text-[14px] tablet:text-[16px]">{labelEn}</span>
          </span>
          <span className="absolute right-4 top-4">
            <KeyHint>{String(index + 1)}</KeyHint>
          </span>
        </button>
      ))}
    </div>
  )
}
