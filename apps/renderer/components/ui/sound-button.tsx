import { Volume2 } from 'lucide-react'

import { cn } from '../../lib/utils'

interface SoundButtonProps {
  className?: string
  disabled: boolean
  onClick: () => void
}

export function SoundButton({ className, disabled, onClick }: SoundButtonProps) {
  return (
    <button
      aria-label="Listen to the sentence"
      className={cn(
        'grid size-11 shrink-0 place-items-center rounded-[3px] text-(--red) enabled:hover:bg-(--gridlo) disabled:opacity-45',
        className,
      )}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <Volume2 aria-hidden="true" className="size-6" />
    </button>
  )
}
