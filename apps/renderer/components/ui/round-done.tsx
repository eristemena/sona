import type { Ref } from 'react'

import { cn } from '../../lib/utils'

const NUMBER_WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

/** Five squares fill a phone. More get smaller, so they need only some rows. */
const squareSize = (count: number) => (count <= 7 ? 'min(88px, 15vw)' : count <= 20 ? 'min(56px, 11vw)' : '32px')

/** The end of a round: one red square for each card or line, and the number in words. */
export function RoundDone({ count, titleRef, unit }: { count: number; titleRef: Ref<HTMLHeadingElement>; unit: string }) {
  return (
    <>
      <div aria-hidden="true" className={cn('flex max-w-[640px] items-start gap-px', count > 7 && 'flex-wrap')}>
        {Array.from({ length: count }, (_, index) => (
          <i className="aspect-square min-w-0 bg-(--red)" key={index} style={{ width: squareSize(count) }} />
        ))}
      </div>
      <h1
        className="mt-6 font-ko text-[32px] font-bold leading-[1.2] outline-none tablet:mt-10 tablet:text-[46px]"
        ref={titleRef}
        tabIndex={-1}
      >
        {NUMBER_WORDS[count - 1] ?? count} {unit}
        {count === 1 ? '' : 's'} done.
      </h1>
    </>
  )
}
