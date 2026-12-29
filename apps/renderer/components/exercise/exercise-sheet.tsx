import type { ReactNode, Ref } from 'react'

import { useFreeWidth } from '../../lib/use-free-width'
import { useIsLowPhone, useIsPhone } from '../../lib/use-is-phone'
import { cn } from '../../lib/utils'
import { fitPaper, paperWidth, type Paper } from '../ui/paper-parts'

/** The place on the desk for a line and its large button. The rows of the paper do not tell how long the line is. */
export function ExerciseSheet({
  bar,
  children,
  foot,
  header,
  ref,
  scrollRef,
  shown,
  strip,
}: {
  /** The large button, and the voice. */
  bar: ReactNode
  children: (paper: Paper, width: number) => ReactNode
  /** A button under the text that never scrolls away. It starts at the edge of the paper. */
  foot?: ReactNode
  header: ReactNode
  ref?: Ref<HTMLElement>
  scrollRef?: Ref<HTMLDivElement>
  /** Each word that can stand on the paper. A row has room for the longest one. */
  shown: string[]
  strip?: ReactNode
}) {
  const isPhone = useIsPhone()
  const isLow = useIsLowPhone()
  const [widthRef, width] = useFreeWidth<HTMLDivElement>()
  const paper = fitPaper(width, shown, { isLow, isPhone })
  const rows = isPhone ? (width > 0 && width < 300 ? 3 : 4) : width >= 900 ? 2 : 3

  return (
    <section aria-label="Build from meaning" className="flex min-h-0 flex-1 flex-col" ref={ref}>
      <h1 className="sr-only">Build from meaning</h1>
      {header}
      <article className="sheet mt-1 flex flex-1 flex-col tall:min-h-0">
        <div
          // "relative" keeps the texts for a screen reader inside, or the page itself would scroll.
          className="relative flex flex-1 flex-col px-4 pt-2.5 low:pt-1.5 tablet:px-9 tablet:pt-[26px] tall:min-h-0 tall:overflow-y-auto tall:[scrollbar-gutter:stable] desktop:px-16 desktop:pt-[30px] desktop:[@media(max-height:819px)]:pt-4"
          ref={scrollRef}
        >
          <div className="flex w-full flex-1 flex-col" ref={widthRef}>
            <div
              className="mx-auto flex max-w-full flex-1 flex-col"
              style={{ width: width > 0 ? paperWidth(paper) : undefined }}
            >
              {children({ ...paper, rows }, width)}
            </div>
          </div>
        </div>
        {strip}
        {foot ? (
          <div className="flex min-h-[54px] shrink-0 items-center border-t border-(--gridlo) px-4 low:min-h-11 tablet:min-h-[62px] tablet:px-9 desktop:px-16">
            {/* The button has 8 px beside its text. */}
            <div className="-ml-2" style={{ paddingLeft: Math.max(0, (width - paperWidth(paper)) / 2) }}>
              {foot}
            </div>
          </div>
        ) : null}
      </article>
      <div className="mt-3 flex h-[104px] shrink-0 gap-2 low:h-[72px] tablet:mt-[22px] tablet:h-[122px] tablet:gap-4">{bar}</div>
    </section>
  )
}

/** The large button at the bottom. */
export const LARGE_BUTTON =
  'h-full min-w-0 flex-1 gap-4 px-3 text-[19px] aria-disabled:cursor-default tablet:text-[21px] desktop:gap-[18px] desktop:text-[24px]'

/** The text above the paper. An error stands in the same place, so the paper does not move. */
export function ExerciseMessage({
  isError = false,
  isHiddenWhenLow = false,
  more = [],
  news,
  text,
}: {
  isError?: boolean
  isHiddenWhenLow?: boolean
  /** Each one is a row on a phone. */
  more?: string[]
  /** The last row. It is not soft, because it is what the learner did not know. */
  news?: ReactNode
  text: string
}) {
  const content = (
    <>
      <span className={cn((isError || more.length > 0) && 'font-semibold', isError && 'text-(--red)')} role={isError ? 'alert' : undefined}>
        {text}
      </span>
      {more.length > 0 ? (
        <span className="text-(--soft) max-tablet:text-[15px]">
          {more.map((one, index) => (
            <span className="max-tablet:block" key={one}>
              {index > 0 ? <span className="max-tablet:hidden"> </span> : null}
              {one}
            </span>
          ))}
        </span>
      ) : null}
      {news ? <span className="max-tablet:text-[15px]">{news}</span> : null}
    </>
  )
  const box = cn(
    'flex min-h-10 shrink-0 flex-col justify-center py-0.5 leading-[1.4] low:min-h-8 low:leading-[1.3]',
    'tablet:min-h-[52px] tablet:flex-row tablet:flex-wrap tablet:items-center tablet:justify-start tablet:gap-x-3 tablet:text-[19px]',
    isHiddenWhenLow && 'low:sr-only',
  )

  return (
    <div data-part="message">
      {/* An error is read out by itself. */}
      <div className={isError ? undefined : box} role="status">
        {isError ? null : content}
      </div>
      {isError ? <div className={box}>{content}</div> : null}
    </div>
  )
}
