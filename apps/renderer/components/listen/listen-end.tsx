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

interface RoundEndProps {
  /** Of the exercise. */
  name: string
  /** The text above the button for more lines. */
  offer: string
  /** Why the next round did not start. */
  failure: string | null
  isStarting: boolean
  lines: number
  /** How many lines the next round has. Null when nobody knows it yet. */
  more: number | null
  onMore: () => void
  onStop: () => void
}

/** After a round. No score, and nothing about hints. */
export function RoundEnd({ failure, isStarting, lines, more, name, offer, onMore, onStop }: RoundEndProps) {
  const titleRef = useFocusedTitle()
  const hasMore = more !== 0

  return (
    <section aria-label={name} className={SHEET}>
      <div className="grid flex-1 gap-x-[72px] gap-y-[26px] px-5 pb-6 pt-9 max-desktop:content-start tablet:gap-y-9 tablet:px-16 tablet:py-10 desktop:grid-cols-[minmax(0,1fr)_minmax(0,480px)] desktop:items-center">
        <div>
          <RoundDone count={lines} titleRef={titleRef} unit="line" />
        </div>
        <div className="grid gap-3 border-(--grid) max-desktop:border-t max-desktop:pt-[26px] desktop:border-l desktop:py-8 desktop:pl-14">
          {hasMore ? <p className="mb-2 text-[17px] tablet:mb-4 tablet:text-[19px]">{offer}</p> : null}
          {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
          {hasMore ? (
            <Button onClick={onMore} variant="primary" working={isStarting && 'Loading...'}>
              {more === null ? 'More lines' : `${more} more ${more === 1 ? 'line' : 'lines'}`}
            </Button>
          ) : null}
          <Button className="min-h-[54px] text-[17px]" onClick={onStop} variant={hasMore ? 'secondary' : 'primary'}>
            Back to Today
          </Button>
        </div>
      </div>
    </section>
  )
}

interface NoLinesProps {
  button: string
  help: string
  name: string
  onPress: () => void
  title: string
}

/** There is no line to build. It is not an error. */
export function NoLines({ button, help, name, onPress, title }: NoLinesProps) {
  const titleRef = useFocusedTitle()

  return (
    <section
      aria-label={name}
      className={cn(SHEET, 'items-start justify-center px-5 pb-6 pt-7 max-tablet:min-h-0 tablet:px-16')}
    >
      <h1 className="title outline-none tablet:text-[46px]" ref={titleRef} tabIndex={-1}>
        {title}
      </h1>
      <p className="mb-7 mt-2.5 text-(--soft) tablet:mb-9 tablet:mt-3">{help}</p>
      <Button className="max-tablet:w-full" onClick={onPress} variant="primary">
        {button}
      </Button>
    </section>
  )
}
