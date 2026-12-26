import { useEffect } from 'react'

import { addAddress, go } from '../../lib/address'
import { cn } from '../../lib/utils'
import { closeCardLesson, useCardLesson } from '../../lib/use-card-lesson'
import { Button } from '../ui/button'
import { ErrorMessage } from '../ui/error-message'

const EVERY_MS = 5000

interface CardLessonNoticeProps {
  className?: string
  onClosed?: () => void
  onReady: (contentItemId: string) => void
}

/** A row above the lessons: Sona makes one from the cards, or could not. */
export function CardLessonNotice({ className, onClosed, onReady }: CardLessonNoticeProps) {
  const [state, setState] = useCardLesson(EVERY_MS)
  const readyId = state?.status === 'ready' ? state.contentItemId : null

  useEffect(() => {
    if (readyId) {
      onReady(readyId)
    }
    // Only when it gets ready, not after each load of the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyId])

  if (state?.status === 'making') {
    return (
      <p
        className={cn('flex min-h-[65px] items-center border-t border-(--grid) desktop:min-h-[66px]', className)}
        data-notice
        role="status"
      >
        Sona is making a lesson from your cards.
      </p>
    )
  }

  return state?.status === 'failed' ? (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-(--grid) py-[18px] tablet:min-h-[92px] tablet:py-4',
        className,
      )}
      data-notice
    >
      <ErrorMessage help={state.message}>The lesson from your cards was not saved.</ErrorMessage>
      <div className="flex items-center gap-[18px] tablet:-mr-2">
        {/* The page shows the reason too, and starts nothing by itself. */}
        <Button onClick={() => go(addAddress('cards'))}>Try again</Button>
        <Button
          onClick={() => {
            closeCardLesson()
            setState({ status: 'none' })
            onClosed?.()
          }}
          variant="plain"
        >
          Close
        </Button>
      </div>
    </div>
  ) : null
}
