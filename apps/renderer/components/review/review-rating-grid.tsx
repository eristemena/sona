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
    <div aria-label="Recall rating" className="grid h-full grid-cols-4 gap-2 tablet:gap-4" role="group">
      {RATING_BUTTONS.map(({ rating, labelKo, labelEn }, index) => (
        <button
          className="sheet relative flex flex-col items-center justify-center gap-x-6 gap-y-1.5 rounded-[3px] enabled:hover:bg-(--gridlo) disabled:text-(--ink)/45 disabled:[&_svg]:opacity-45 desktop:flex-row desktop:justify-start desktop:px-[30px]"
          disabled={disabled}
          key={rating}
          onClick={() => onRate(rating)}
          type="button"
        >
          <RatingMark className="size-10 tablet:size-[46px]" rating={rating} />
          {/* Its name for a screen reader. An `aria-label` can have only one language. */}
          <span className="sr-only">
            {labelEn} <span lang="ko">{labelKo}</span>
          </span>
          <span aria-hidden="true" className="text-center leading-tight desktop:text-left">
            <span className="block font-ko text-[18px] font-bold tablet:text-[24px]" lang="ko">
              {labelKo}
            </span>
            <span className="block text-[14px] tablet:text-[16px]">{labelEn}</span>
          </span>
          <span className="hidden desktop:ml-auto desktop:block">
            <KeyHint>{String(index + 1)}</KeyHint>
          </span>
        </button>
      ))}
    </div>
  )
}
