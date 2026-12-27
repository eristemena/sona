import { useEffect, useRef } from 'react'

import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ErrorMessage } from '../ui/error-message'
import { RoundDone } from '../ui/round-done'

const SHEET =
  'sheet flex min-h-[calc(100dvh-61px-var(--bar-row)-var(--edge-bottom))] flex-col tablet:min-h-[calc(100dvh-112px-var(--edge-bottom))]'

function useFocusedTitle() {
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), [])
  return titleRef
}

interface ListenEndProps {
  /** Why the next round did not start. */
  failure: string | null
  isStarting: boolean
  lines: number
  /** How many lines the next round has. */
  more: number
  onMore: () => void
  onStop: () => void
}

/** After a round. No score, and nothing about hints. */
export function ListenEnd({ failure, isStarting, lines, more, onMore, onStop }: ListenEndProps) {
  const titleRef = useFocusedTitle()

  return (
    <section aria-label="Listen and build" className={SHEET}>
      <div className="grid flex-1 gap-x-[72px] gap-y-[26px] px-5 pb-6 pt-9 max-desktop:content-start tablet:gap-y-9 tablet:px-16 tablet:py-10 desktop:grid-cols-[minmax(0,1fr)_minmax(0,480px)] desktop:items-center">
        <div>
          <RoundDone count={lines} titleRef={titleRef} unit="line" />
        </div>
        <div className="grid gap-3 border-(--grid) max-desktop:border-t max-desktop:pt-[26px] desktop:border-l desktop:py-8 desktop:pl-14">
          {more > 0 ? <p className="mb-2 text-[17px] tablet:mb-4 tablet:text-[19px]">Stop here, or hear some more.</p> : null}
          {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
          {more > 0 ? (
            <Button onClick={onMore} variant="primary" working={isStarting && 'Loading...'}>
              {more} more {more === 1 ? 'line' : 'lines'}
            </Button>
          ) : null}
          <Button className="min-h-[54px] text-[17px]" onClick={onStop} variant={more > 0 ? 'secondary' : 'primary'}>
            Back to Today
          </Button>
        </div>
      </div>
    </section>
  )
}

/** Nothing was heard yet. Today does not show the way here then. */
export function NoLines({ onStop }: { onStop: () => void }) {
  const titleRef = useFocusedTitle()

  return (
    <section
      aria-label="Listen and build"
      className={cn(SHEET, 'items-start justify-center px-5 pb-6 pt-7 max-tablet:min-h-0 tablet:px-16')}
    >
      <h1 className="title outline-none tablet:text-[46px]" ref={titleRef} tabIndex={-1}>
        No lines to build yet.
      </h1>
      <p className="mb-7 mt-2.5 text-(--soft) tablet:mb-9 tablet:mt-3">Play a lesson first. Its lines come here.</p>
      <Button className="max-tablet:w-full" onClick={onStop} variant="primary">
        Back to Today
      </Button>
    </section>
  )
}
