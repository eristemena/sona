import type { ReactNode } from 'react'

import { LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { BackLink } from '../ui/page-link'

/** A lesson that is not there yet, or not any more. The way back works at once. */
export function LessonFrame({
  children,
  errorMessage,
  onRetry,
}: {
  children?: ReactNode
  errorMessage?: string | null
  onRetry: () => void
}) {
  return (
    <div className="flex h-full flex-col bg-(--paper)">
      <header className="flex h-[60px] shrink-0 items-center border-b border-(--line) px-2.5 tablet:h-16 tablet:px-6 desktop:px-8">
        <BackLink />
      </header>
      {children ? (
        <div className="px-5 py-7 tablet:px-10">{children}</div>
      ) : errorMessage ? (
        <LoadError className="px-5 py-7 tablet:px-10" message={errorMessage} onRetry={onRetry} />
      ) : (
        <Loading className="flex-1" />
      )}
    </div>
  )
}
