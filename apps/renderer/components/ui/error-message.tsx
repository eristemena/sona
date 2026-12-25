import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'

/** Something went wrong. A screen reader says it at once. */
export function ErrorMessage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-[1.25rem] border border-[color-mix(in_srgb,var(--danger)_50%,var(--border))] bg-[color-mix(in_srgb,var(--danger)_12%,var(--bg-base))] px-4 py-3 text-sm text-(--text-primary)',
        className,
      )}
      role="alert"
    >
      {children}
    </div>
  )
}

export function LoginEndedMessage({ className }: { className?: string }) {
  return (
    <ErrorMessage {...(className ? { className } : {})}>
      Your login ended. Copy your new text, then reload the page.
    </ErrorMessage>
  )
}
