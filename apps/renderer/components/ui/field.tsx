import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'

/** A line under the text, no box. At least 16 px, or a phone zooms in. */
export const fieldClassName =
  'w-full min-w-0 rounded-none border-b-[1.5px] border-(--soft) bg-transparent py-2.5 text-[17px] outline-none focus:border-(--ink) focus:shadow-[0_0.5px_0_var(--ink)]'

/** A name above a field. */
export function Field({ children, className, label }: { children: ReactNode; className?: string; label: ReactNode }) {
  return (
    <label className={cn('block', className)}>
      <span className="block font-semibold">{label}</span>
      {children}
    </label>
  )
}
