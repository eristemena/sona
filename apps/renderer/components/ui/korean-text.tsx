import { Fragment } from 'react'

// One part goes from the first to the last Korean letter, with the spaces, signs and numbers between them.
const KOREAN_PART = /(\d*[가-힣ㄱ-ㆎ](?:[\d\s.,!?~·'’-]*[가-힣ㄱ-ㆎ])*)/

/** The place of a found word. */
interface Mark {
  start: number
  end: number
}

/** A text that can have Korean in it. A screen reader then reads the Korean parts with a Korean voice. */
export function KoreanText({ children, marks = [] }: { children: string; marks?: Mark[] | undefined }) {
  let start = 0
  return children.split(KOREAN_PART).map((part, index) => {
    const text = <MarkedText from={start} marks={marks} text={part} />
    start += part.length
    return index % 2 === 1 ? (
      <span key={index} lang="ko">
        {text}
      </span>
    ) : (
      <Fragment key={index}>{text}</Fragment>
    )
  })
}

/** The found words have a straight red line. They stay in the same text, so a screen reader reads 우산이 as one word. */
export function MarkedText({ from = 0, marks, text }: { from?: number; marks: Mark[]; text: string }) {
  const parts = []
  let at = 0
  for (const mark of marks) {
    const [start, end] = [Math.max(at, mark.start - from), Math.min(text.length, mark.end - from)]
    if (start < end) {
      parts.push(
        text.slice(at, start),
        <span className="border-b-2 border-(--red)" data-found="" key={start}>
          {text.slice(start, end)}
        </span>,
      )
      at = end
    }
  }
  return at === 0 ? text : [...parts, text.slice(at)]
}
