import type { CSSProperties } from 'react'

import { cn } from '../../lib/utils'

/** A circle with the red pen. The word around it needs `relative`. */
export function RedCircle({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      className={cn(
        'draw-circle pointer-events-none absolute -inset-x-[9px] -inset-y-[2px] h-[calc(100%+4px)] w-[calc(100%+18px)] overflow-visible',
        className,
      )}
      fill="none"
      preserveAspectRatio="none"
      stroke="var(--red)"
      strokeLinecap="round"
      strokeWidth="2.6"
      style={style}
      viewBox="0 0 100 100"
    >
      <path
        d="M18 14C48 -2 92 4 98 42C103 82 62 102 32 97C4 92 -6 50 8 26C16 10 42 2 66 5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
