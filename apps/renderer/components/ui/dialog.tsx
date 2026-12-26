import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useRef, type ReactNode, type RefObject } from 'react'

import { cn } from '../../lib/utils'

/** A sheet over the page. Esc closes it, and the focus goes back to the button that opened it. */
export function Dialog({
  children,
  className,
  description,
  hasCloseButton = false,
  onClose,
  open,
  title,
  firstFocus,
  opener,
}: {
  children: ReactNode
  className?: string
  description?: ReactNode
  hasCloseButton?: boolean
  onClose: () => void
  open: boolean
  title: ReactNode
  /** Gets the focus first. */
  firstFocus?: RefObject<HTMLElement | null>
  /** Only when another element than the one with the focus opened it. */
  opener?: HTMLElement | null
}) {
  const openerRef = useRef<HTMLElement | null>(null)

  return (
    <DialogPrimitive.Root onOpenChange={(nextOpen) => (nextOpen ? undefined : onClose())} open={open}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-(--veil)" />
        <DialogPrimitive.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'sheet fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-32px-2*var(--edge-bottom))] w-[min(100vw-24px,520px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-6 tablet:p-10',
            className,
          )}
          onCloseAutoFocus={(event) => {
            // Radix knows only its own trigger, and Sona has none.
            event.preventDefault()
            // After a delete, the next row has the focus already.
            if (document.activeElement === document.body) {
              openerRef.current?.focus({ preventScroll: true })
            }
          }}
          onOpenAutoFocus={(event) => {
            openerRef.current = opener ?? (document.activeElement as HTMLElement | null)
            if (firstFocus?.current) {
              event.preventDefault()
              firstFocus.current.focus()
            }
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <DialogPrimitive.Title className="font-ko text-[22px] font-bold leading-tight tablet:text-[27px]">
              {title}
            </DialogPrimitive.Title>
            {hasCloseButton ? (
              <DialogPrimitive.Close className="-mr-2.5 -mt-2 grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-(--gridlo)">
                <X aria-hidden="true" className="size-[22px]" />
                <span className="sr-only">Close</span>
              </DialogPrimitive.Close>
            ) : null}
          </div>
          {description ? (
            <DialogPrimitive.Description className="mt-3 text-(--soft)">{description}</DialogPrimitive.Description>
          ) : null}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
