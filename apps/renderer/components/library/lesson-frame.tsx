import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '../ui/button'
import { LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'

/** A lesson that is not there yet, or not any more. The way back works at once. */
export function LessonFrame({
  children,
  errorMessage,
  onBackToLibrary,
  onRetry,
}: {
  children?: ReactNode
  errorMessage?: string | null
  onBackToLibrary: () => void
  onRetry: () => void
}) {
  return (
    <div className="flex h-full flex-col bg-(--paper)">
      <header className="flex h-[60px] shrink-0 items-center border-b border-(--line) px-2.5 tablet:h-16 tablet:px-6 desktop:px-8">
        <Button aria-label="Back to library" className="font-medium" onClick={onBackToLibrary} variant="plain">
          <ArrowLeft aria-hidden="true" className="size-5" />
          Library
        </Button>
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
