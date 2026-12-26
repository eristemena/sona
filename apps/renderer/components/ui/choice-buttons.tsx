import { useId, type ReactNode } from 'react'

import { cn } from '../../lib/utils'

interface ChoiceButtonsProps<Value extends string | number | boolean> {
  /** What a screen reader says for the whole row. */
  label: string
  className?: string
  options: ReadonlyArray<{ value: Value; label: ReactNode; lang?: string }>
  value: Value
  onChange: (value: Value) => void
}

/** One choice from a few, joined in one row. The arrow keys work as in any list of radio buttons. */
export function ChoiceButtons<Value extends string | number | boolean>({
  label,
  className,
  options,
  value,
  onChange,
}: ChoiceButtonsProps<Value>) {
  const name = useId()

  return (
    <div aria-label={label} className={cn('flex max-w-full max-[359px]:flex-wrap', className)} role="radiogroup">
      {options.map((option) => (
        <label
          className={cn(
            'relative -ml-[1.5px] flex min-h-11 cursor-pointer items-center justify-center border-[1.5px] px-2 py-1 text-center [overflow-wrap:normal] first:ml-0 tablet:px-5',
            'has-[:focus-visible]:z-20 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-(--ink)',
            option.value === value
              ? 'z-10 border-(--btn) bg-(--btn) font-semibold text-(--btnt)'
              : 'border-(--edge) hover:bg-(--gridlo)',
          )}
          key={String(option.value)}
          lang={option.lang}
        >
          <input
            checked={option.value === value}
            className="sr-only"
            name={name}
            onChange={() => onChange(option.value)}
            type="radio"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

export const LEVEL_OPTIONS = [
  { value: 1, label: '초급', lang: 'ko' },
  { value: 2, label: '중급', lang: 'ko' },
  { value: 3, label: '고급', lang: 'ko' },
] as const
