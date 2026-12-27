import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'

/** What stands under the name of a row. A problem is red. */
export interface RowText {
  text: string
  isProblem: boolean
}

export const ok = (text: string): RowText => ({ text, isProblem: false })
export const problem = (text: string): RowText => ({ text, isProblem: true })

/** On a phone the choices share the full width. */
export const WIDE_CHOICE = 'max-tablet:w-full max-tablet:*:flex-auto max-tablet:*:px-2'

export function Row({
  children,
  help,
  isWide = false,
  text,
  title,
}: {
  children: ReactNode
  /** On a phone the control stands under the text. */
  isWide?: boolean
  help?: string | null
  text: RowText
  title: string
}) {
  return (
    <div
      className="flex min-h-[78px] flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-(--gridlo) py-3 tablet:gap-x-8"
      data-row={title}
    >
      <div className={cn('min-w-0 flex-[1_1_130px]', isWide && 'max-tablet:basis-full')}>
        <p className="text-[17px] font-semibold">{title}</p>
        <p
          aria-live="polite"
          className={cn(text.isProblem ? 'font-medium text-(--red)' : 'text-(--soft)')}
        >
          {text.text}
        </p>
        {help ? <p className="text-(--soft)">{help}</p> : null}
      </div>
      {children}
    </div>
  )
}
