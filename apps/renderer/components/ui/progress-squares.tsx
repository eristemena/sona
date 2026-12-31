import { cn } from '../../lib/utils'

interface ProgressSquaresProps {
  className?: string
  /** Nobody started. Then no square is the one of now. */
  isNew?: boolean
  /** How many are done. The next one is the one of now. */
  done: number
  total: number
}

const DONE = 'border-(--red) bg-(--red)'
const NOW = 'border-(--red) bg-(--hl)'

const MOST_SQUARES = 80
/** Each of them has 4 px, and 2 px to the next one. */
export const hasRoomForSquares = (total: number, width: number) => total > MOST_SQUARES || total * 6 - 2 <= width

/** For a lesson with too many sentences. */
export function SentenceBar({ className, done, total }: { className?: string | undefined; done: number; total: number }) {
  return (
    <div aria-hidden="true" className={cn('h-[13px] max-w-[640px] border border-(--grid)', className)}>
      <div className="h-full bg-(--red)" style={{ width: `${(done / total) * 100}%` }} />
    </div>
  )
}

/** One square for each sentence. The words beside it say the same, so a screen reader does not need it. */
export function SentenceSquares({ className, done, isNew = false, total }: ProgressSquaresProps) {
  if (total > MOST_SQUARES) {
    return <SentenceBar className={className} done={done} total={total} />
  }

  return (
    <div aria-hidden="true" className={cn('flex h-[13px] gap-0.5', className)}>
      {Array.from({ length: total }, (_, index) => (
        <i
          className={cn(
            'min-w-0 max-w-[9px] flex-1 border border-(--grid)',
            index < done ? DONE : index === done && !isNew && NOW,
          )}
          key={index}
        />
      ))}
    </div>
  )
}

/** One square for each line of a round that waits. */
export function LineSquares({ className, done, total }: ProgressSquaresProps) {
  return (
    <span aria-hidden="true" className={cn('flex shrink-0 gap-0.5', className)}>
      {Array.from({ length: total }, (_, index) => (
        <i
          className={cn('size-[13px] border border-(--grid)', index < done ? DONE : index === done && NOW)}
          key={index}
        />
      ))}
    </span>
  )
}

/** One square for each card of a round. A large round has smaller squares, and a very large one has a bar. */
export function CardSquares({ className, done, total }: ProgressSquaresProps) {
  const width = 'max-w-[126px] tablet:max-w-[150px] desktop:max-w-[420px]'
  if (total > 20) {
    return (
      <div
        aria-hidden="true"
        className={cn('h-5 w-[420px] border border-(--red) bg-(--paper) tablet:h-[26px]', width, className)}
      >
        <div className="h-full bg-(--red)" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    )
  }

  return (
    <div aria-hidden="true" className={cn('flex min-w-0 pr-px', width, className)}>
      {Array.from({ length: total }, (_, index) => (
        <i
          className={cn(
            '-mr-px h-5 w-5 min-w-1 border border-(--red) bg-(--paper) tablet:h-[26px] tablet:w-[26px]',
            index < done ? DONE : index === done && NOW,
          )}
          key={index}
        />
      ))}
    </div>
  )
}
