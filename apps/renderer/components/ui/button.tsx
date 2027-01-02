import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '../../lib/utils'

const buttonVariants = cva(
  // `not-disabled`, and not `enabled`: a link is never enabled.
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2.5 rounded-[3px] font-semibold disabled:opacity-45',
  {
    variants: {
      variant: {
        /** One on each page. */
        primary: 'min-h-[54px] bg-(--btn) px-[26px] text-[17px] text-(--btnt) not-disabled:hover:opacity-88',
        secondary: 'border-[1.5px] border-(--ink) px-[18px] text-(--ink) not-disabled:hover:bg-(--gridlo)',
        /** Soft text is too weak on the hover colour, so it gets --ink there. */
        plain: 'min-w-11 px-2 text-(--ink) not-disabled:hover:bg-(--gridlo) not-disabled:hover:text-(--ink)',
        /** Shows more lines. The line under it keeps it apart from a line of Korean. */
        more: 'text-(--ink) underline decoration-1 underline-offset-4 [text-decoration-skip-ink:none] not-disabled:hover:decoration-2',
        /** Only Clear and Delete, and throwing away new text. */
        danger: 'border-[1.5px] border-(--red) px-[18px] text-(--red) not-disabled:hover:bg-(--red) not-disabled:hover:text-(--paper)',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  },
)

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>

/** For a link that looks like a button. */
export const buttonClassName = (variant: ButtonVariant, className?: string) => cn(buttonVariants({ variant }), className)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** What it does now, for example "Saving...". It keeps its colour, and another click does nothing. */
  working?: string | false | undefined
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, className, onClick, variant, working, ...props }, ref) => (
    <button
      type="button"
      {...props}
      aria-disabled={working ? true : props['aria-disabled']}
      className={cn(buttonVariants({ variant }), className)}
      onClick={working ? undefined : onClick}
      ref={ref}
    >
      {working || children}
    </button>
  ),
)

Button.displayName = 'Button'

export { Button }
