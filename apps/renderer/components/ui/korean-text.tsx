import { Fragment } from 'react'

// One part goes from the first to the last Korean letter, with the spaces, signs and numbers between them.
const KOREAN_PART = /(\d*[가-힣ㄱ-ㆎ](?:[\d\s.,!?~·'’-]*[가-힣ㄱ-ㆎ])*)/

/** English text that can have Korean in it. A screen reader then reads the Korean parts with a Korean voice. */
export function KoreanText({ children }: { children: string }) {
  return children.split(KOREAN_PART).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} lang="ko">
        {part}
      </span>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  )
}
