import { Volume2 } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'

interface SoundButtonProps {
  className?: string
  disabled?: boolean
  label?: ReactNode
  onClick: () => void
}

export function SoundButton({ className, disabled = false, label = 'Listen to the sentence', onClick }: SoundButtonProps) {
  return (
    <button
      className={cn(
        'relative grid size-11 shrink-0 place-items-center rounded-[3px] text-(--red) enabled:hover:bg-(--gridlo) disabled:opacity-45',
        className,
      )}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <Volume2 aria-hidden="true" className="size-6" />
      <span className="sr-only">{label}</span>
    </button>
  )
}
