import type { CSSProperties } from 'react'

import { cn } from '../../lib/utils'

/** A line with the red pen, under a word from the cards. The word needs `relative`. */
export function PenLine({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      className={cn('pointer-events-none absolute overflow-visible', className)}
      data-pen-line
      fill="none"
      preserveAspectRatio="none"
      stroke="var(--red)"
      strokeLinecap="round"
      strokeWidth="2.6"
      style={style}
      viewBox="0 0 100 10"
    >
      <path d="M1 6C22 3 47 7 70 5C82 4 92 4 99 6" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
