import { cn } from '../../lib/utils'

interface SwitchProps {
  checked: boolean
  label: string
  onChange: (checked: boolean) => void
  /** Large in Settings and in a menu, small in the header of a lesson. */
  size?: 'small' | 'large'
}

export function Switch({ checked, label, onChange, size = 'large' }: SwitchProps) {
  return (
    <button
      aria-checked={checked}
      aria-label={label}
      className="group grid min-h-11 min-w-11 shrink-0 place-items-center"
      onClick={() => onChange(!checked)}
      role="switch"
      type="button"
    >
      <span
        className={cn(
          'flex p-[3px]',
          size === 'large' ? 'h-7 w-[50px] rounded-[14px]' : 'h-[22px] w-[38px] rounded-[11px]',
          checked ? 'justify-end bg-(--red)' : 'bg-(--soft)',
        )}
      >
        <span className={cn('bg-(--knob)', size === 'large' ? 'size-[22px] rounded-[11px]' : 'size-4 rounded-[8px]')} />
      </span>
    </button>
  )
}
