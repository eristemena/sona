import { ArrowLeft } from 'lucide-react'
import type { ComponentProps } from 'react'

import { addAddress, goBack, leavePage, useWayBack } from '../../lib/address'
import { cn } from '../../lib/utils'
import { buttonClassName, type ButtonVariant } from './button'

interface PageLinkProps extends ComponentProps<'a'> {
  href: string
  onOpen: () => void
}

/** A link to a page of Sona. A new tab or a new window is the work of the browser. */
export function PageLink({ onOpen, ...props }: PageLinkProps) {
  return (
    <a
      {...props}
      onClick={(event) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey) {
          // The browser would load Sona again.
          event.preventDefault()
          onOpen()
        }
      }}
    />
  )
}

/** It looks like a button. */
export const ButtonLink = ({ className, variant, ...props }: PageLinkProps & { variant: ButtonVariant }) => (
  <PageLink className={buttonClassName(variant, className)} {...props} />
)

interface BackLinkProps {
  className?: string
  /** On a phone, only the arrow. */
  isShortOnPhone?: boolean
  /** To ask first. */
  onLeave?: () => void
  /** On a phone, a form goes back to the list of ways when that is the page before it. */
  toWays?: boolean
}

/** The way out at the top left, with the name of the page that it opens. */
export function BackLink({ className, isShortOnPhone = false, onLeave = leavePage, toWays = false }: BackLinkProps) {
  const way = useWayBack()
  const isToWays = toWays && way.isAfterWays
  const name = isToWays ? 'Add a lesson' : way.name

  return (
    <ButtonLink
      aria-label={`Back to ${name}`}
      className={cn('font-medium', className)}
      href={isToWays ? addAddress() : way.address}
      onOpen={isToWays ? () => goBack(addAddress()) : onLeave}
      variant="plain"
    >
      <ArrowLeft aria-hidden="true" className="size-5" />
      <span className={cn(isShortOnPhone && 'hidden tablet:inline')}>{name}</span>
    </ButtonLink>
  )
}
