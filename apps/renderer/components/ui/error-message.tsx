import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'
import { Button } from './button'

/** Only a new page helps. The app on a phone has no reload button of its own, so the message brings one. */
export const asksForReload = (message: ReactNode) => typeof message === 'string' && /reload the page/i.test(message)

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
    <div className={className}>
      <div role="alert">
        <p className="font-medium text-(--red)">{children}</p>
        {help ? <p className="mt-1 text-(--soft)">{help}</p> : null}
      </div>
      {/* The browser asks first when there is new text. */}
      {asksForReload(children) ? (
        <Button className="mt-4 min-h-12 text-[16px]" onClick={() => window.location.reload()}>
          Reload
        </Button>
      ) : null}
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
  return (
    <div className={cn('space-y-5', className)}>
      <ErrorMessage className="text-[19px]" help={help}>
        {message}
      </ErrorMessage>
      {asksForReload(message) ? null : <Button onClick={onRetry}>Try again</Button>}
    </div>
  )
}
