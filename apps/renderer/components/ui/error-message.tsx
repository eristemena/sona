import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'
import { NOT_READY_MESSAGE } from '../../lib/web-api'
import { Button } from './button'

/** Something went wrong. A screen reader says it at once. `help` says what still works, or what to do. */
export function ErrorMessage({
  children,
  className,
  help,
}: {
  children: ReactNode
  className?: string
  help?: ReactNode
}) {
  return (
    <div className={className} role="alert">
      <p className="font-medium text-(--red)">{children}</p>
      {help ? <p className="mt-1 text-(--soft)">{help}</p> : null}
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

/** A page or a part of it could not load. It stands in the place of the content. */
export function LoadError({
  className,
  help,
  message,
  onRetry,
}: {
  className?: string
  help?: ReactNode
  message: string
  onRetry: () => void
}) {
  const isNotReady = message === NOT_READY_MESSAGE

  return (
    <div className={cn('space-y-5', className)}>
      <ErrorMessage className="text-[19px]" help={help}>
        {message}
      </ErrorMessage>
      <Button onClick={isNotReady ? () => window.location.reload() : onRetry}>
        {isNotReady ? 'Reload' : 'Try again'}
      </Button>
    </div>
  )
}
