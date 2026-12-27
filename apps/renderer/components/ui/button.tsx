import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '../../lib/utils'

const buttonVariants = cva(
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2.5 rounded-[3px] font-semibold disabled:opacity-45',
  {
    variants: {
      variant: {
        /** One on each page. */
        primary: 'min-h-[54px] bg-(--btn) px-[26px] text-[17px] text-(--btnt) enabled:hover:opacity-88',
        secondary: 'border-[1.5px] border-(--ink) px-[18px] text-(--ink) enabled:hover:bg-(--gridlo)',
        /** Soft text is too weak on the hover colour, so it gets --ink there. */
        plain: 'min-w-11 px-2 text-(--ink) enabled:hover:bg-(--gridlo) enabled:hover:text-(--ink)',
        /** Only Clear and Delete, and throwing away new text. */
        danger: 'border-[1.5px] border-(--red) px-[18px] text-(--red) enabled:hover:bg-(--red) enabled:hover:text-(--paper)',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  },
)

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
