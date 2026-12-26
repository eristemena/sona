import { useRef, type ReactNode } from 'react'

import { Button } from './button'
import { Dialog } from './dialog'

interface QuestionProps {
  open: boolean
  title: ReactNode
  children: ReactNode
  /** Changes nothing. It has the focus first. */
  noLabel: string
  yesLabel: string
  yesVariant?: 'danger' | 'primary'
  working?: string | false
  error?: ReactNode
  onNo: () => void
  onYes: () => void
}

export function Question({
  open,
  title,
  children,
  noLabel,
  yesLabel,
  yesVariant = 'danger',
  working,
  error,
  onNo,
  onYes,
}: QuestionProps) {
  const noRef = useRef<HTMLButtonElement | null>(null)

  return (
    <Dialog description={children} firstFocus={noRef} onClose={onNo} open={open} title={title}>
      {error ? <div className="mt-5">{error}</div> : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button className="min-h-[54px] px-[26px]" onClick={onYes} variant={yesVariant} working={working}>
          {yesLabel}
        </Button>
        <Button className="min-h-[54px] px-[26px]" onClick={onNo} ref={noRef}>
          {noLabel}
        </Button>
      </div>
    </Dialog>
  )
}
