import { cn } from '../../lib/utils'

/** One word, big, always in one row. `size` is the largest size, any CSS length. */
export function PracticeSquares({
  className,
  hasHelpLines = true,
  size,
  word,
}: {
  className?: string
  /** The thin cross in each square. Small squares have none. */
  hasHelpLines?: boolean
  size: string
  word: string
}) {
  const letters = [...word]
  const square = `min(${size}, (100cqw - 1px) / ${letters.length} + 1px)`

  return (
    <span className={cn('flex w-full [container-type:inline-size]', className)} lang="ko">
      <span className="sr-only select-none">{word}</span>
      <span aria-hidden="true" className="flex pr-px">
        {letters.map((letter, index) => (
          <span
            className={cn(
              'relative -mr-px grid shrink-0 place-items-center border border-(--grid) font-ko font-bold leading-none',
              hasHelpLines &&
                'before:absolute before:inset-y-0 before:left-1/2 before:w-px before:bg-(--gridlo) after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-(--gridlo)',
            )}
            key={index}
            style={{ width: square, height: square, fontSize: `calc(${square} * 0.7)` }}
          >
            <span className="z-1">{letter}</span>
          </span>
        ))}
      </span>
    </span>
  )
}
