import type { ReviewRating } from '@sona/domain/content'

import { cn } from '../../lib/utils'

/** How a Korean teacher marks work. Drawn by hand on purpose. */
const MARKS: Record<ReviewRating, string[]> = {
  again: ['M31 9L13 39'],
  hard: ['M24 9L40 38H9Z'],
  good: ['M27 8C10 6 6 24 11 33C17 44 38 42 41 26C43 13 32 7 21 10'],
  easy: [
    'M27 5C8 3 3 24 8 34C15 47 41 45 45 26C47 11 33 3 19 8',
    'M26 15C16 14 14 24 17 29C21 35 33 33 34 25C34 18 29 15 23 17',
  ],
}

/** For a screen reader, where the mark stands alone. */
export const RATING_NAMES: Record<ReviewRating, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' }

export function RatingMark({ className, rating }: { className?: string; rating: ReviewRating }) {
  return (
    <svg
      aria-hidden="true"
      className={cn('size-[46px] shrink-0 text-(--red)', className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3.2"
      viewBox="0 0 48 48"
    >
      {MARKS[rating].map((path) => (
        <path d={path} key={path} />
      ))}
    </svg>
  )
}
