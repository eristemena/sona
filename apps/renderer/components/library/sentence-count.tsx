import { useId, type KeyboardEvent, type MouseEvent } from 'react'

import { cn } from '../../lib/utils'

const MIN = 5
const MAX = 30

interface SentenceCountProps {
  onChange: (count: number) => void
  value: number
}

/** How many sentences Sona makes. One square for each, and it works as a slider. */
export function SentenceCount({ onChange, value }: SentenceCountProps) {
  const id = useId()
  const choose = (count: number) => onChange(Math.max(MIN, Math.min(MAX, count)))

  function onKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowRight: value + 1,
      ArrowUp: value + 1,
      ArrowLeft: value - 1,
      ArrowDown: value - 1,
      Home: MIN,
      End: MAX,
    }[event.key]
    if (next !== undefined) {
      event.preventDefault()
      choose(next)
    }
  }

  function onClick(event: MouseEvent) {
    const square = (event.target as HTMLElement).closest<HTMLElement>('[data-count]')
    if (square) {
      choose(Number(square.dataset.count))
    }
  }

  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 tablet:grid-cols-[minmax(0,660px)_auto] tablet:justify-start">
      <p className="text-[17px] font-semibold tablet:col-span-2" id={`${id}-label`}>
        How many sentences?
      </p>
      <span
        aria-hidden="true"
        className="font-ko text-[26px] font-bold leading-none tablet:order-1 tablet:w-10 tablet:text-[32px]"
      >
        {value}
      </span>
      <div
        aria-describedby={`${id}-help`}
        aria-labelledby={`${id}-label`}
        aria-valuemax={MAX}
        aria-valuemin={MIN}
        aria-valuenow={value}
        aria-valuetext={`${value} sentences`}
        className="grid cursor-pointer grid-cols-[repeat(15,minmax(0,1fr))] pb-px pr-px max-tablet:col-span-2 tablet:grid-cols-[repeat(30,minmax(0,1fr))]"
        onClick={onClick}
        onKeyDown={onKeyDown}
        role="slider"
        tabIndex={0}
      >
        {Array.from({ length: MAX }, (_, index) => (
          <i
            className={cn(
              '-mb-px -mr-px h-8 border border-(--grid) tablet:h-[30px]',
              // One row is too low for a finger, so it also takes the space above and below.
              'tablet:max-desktop:relative tablet:max-desktop:after:absolute tablet:max-desktop:after:-inset-x-px tablet:max-desktop:after:-inset-y-2',
              index < value && 'bg-(--red) shadow-[inset_-1px_0_0_var(--grid)]',
            )}
            data-chosen={index < value ? '' : undefined}
            data-count={index + 1}
            key={index}
          />
        ))}
      </div>
      <p className="col-span-2 text-(--soft) tablet:order-2" id={`${id}-help`}>
        {MIN} to {MAX}. Click a square to choose.
      </p>
    </div>
  )
}
