import type { Words } from '../../lib/build-words'
import { cn } from '../../lib/utils'
import { KeyHint } from '../ui/key-hint'

/** The mixed words. Each one keeps its place and its key until the line is there. */
export function LineWords({
  className,
  onPlace,
  words: { places, tray },
}: {
  className?: string
  onPlace: (number: number) => void
  words: Words
}) {
  const box = cn(
    'inline-flex h-[46px] min-w-[46px] items-center justify-center gap-3 rounded-[3px] border-[1.5px] px-[13px] font-ko text-[21px] font-bold leading-none',
    'low:h-11 low:min-w-11 tablet:h-14 tablet:min-w-14 tablet:px-5 tablet:text-[26px] desktop:h-[62px] desktop:min-w-[62px] desktop:text-[28px]',
  )

  return (
    <div aria-label="Words" className={cn('flex flex-wrap gap-2.5 low:gap-2 tablet:gap-3.5', className)} role="group">
      {tray.map((text, number) => {
        const content = (
          <>
            <span className="hidden opacity-60 desktop:flex">
              <KeyHint>{String((number + 1) % 10)}</KeyHint>
            </span>
            <span lang="ko">{text}</span>
          </>
        )
        // It leaves its place empty, so the others do not move.
        return places.includes(number) ? (
          <span
            aria-hidden="true"
            className={cn(box, 'border-dashed border-(--line) *:invisible')}
            data-tray={number}
            data-word={text}
            key={number}
          >
            {content}
          </span>
        ) : (
          <button
            className={cn(box, 'border-(--edge) bg-(--paper) hover:bg-(--gridlo)')}
            data-tray={number}
            data-word={text}
            key={number}
            onClick={() => onPlace(number)}
            type="button"
          >
            {content}
          </button>
        )
      })}
    </div>
  )
}
