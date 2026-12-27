import { ArrowLeft, X } from 'lucide-react'

import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { CardSquares } from '../ui/progress-squares'

interface ReviewHeaderProps {
  cardsDone: number
  cardsInRound: number
  /** Edit card has its own page on a phone, with its own way back. */
  isEditing?: boolean
  /** The voice needs longer. A phone has no other place to say that. */
  isLoading?: boolean
  onCancelEdit?: () => void
  onStop: () => void
  actions?: React.ReactNode
  unit?: 'card' | 'line'
}

/** In the place of the menu, and as high. */
export function ReviewHeader({
  actions,
  cardsDone,
  cardsInRound,
  isEditing = false,
  isLoading = false,
  onCancelEdit,
  onStop,
  unit = 'card',
}: ReviewHeaderProps) {
  const card = cardsDone + 1

  return (
    <header className="h-[68px] shrink-0">
      {isEditing ? (
        <div className="flex h-full items-center tablet:hidden">
          <Button className="-ml-2 font-medium" onClick={onCancelEdit} variant="plain">
            <ArrowLeft aria-hidden="true" className="size-5" />
            Edit card
          </Button>
        </div>
      ) : null}
      <div
        className={cn(
          'grid h-full grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-x-3 tablet:gap-x-6 tablet:max-[740px]:grid-cols-[auto_1fr_auto]',
          isEditing && 'max-tablet:hidden',
        )}
      >
        <Button className="-ml-2 justify-self-start whitespace-nowrap font-medium" onClick={onStop} variant="plain">
          <X aria-hidden="true" className="size-[22px]" />
          <span className="max-[740px]:sr-only">Stop for now</span>
        </Button>
        {cardsInRound > 0 ? (
          <>
            <div className="flex min-w-0 items-center gap-[18px]">
              <CardSquares className="flex-1" done={cardsDone} total={cardsInRound} />
              <span className="shrink-0 max-tablet:hidden">
                {unit} {card} of {cardsInRound}
              </span>
            </div>
            <span className="justify-self-end whitespace-nowrap text-(--soft) tablet:hidden">
              {isLoading ? 'Loading...' : `${card} of ${cardsInRound}`}
            </span>
            <div className="flex justify-self-end whitespace-nowrap max-tablet:hidden">{actions}</div>
          </>
        ) : null}
      </div>
    </header>
  )
}
