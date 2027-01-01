import type { WordPlace } from '@sona/domain/content/word-place'

/** A normal line of Korean. The marked word has a red line under it. */
export function SentenceWithWord({ mark, sentence }: { mark: WordPlace | null; sentence: string }) {
  if (!mark) {
    return sentence
  }

  return (
    <>
      {sentence.slice(0, mark.start)}
      <span className="shadow-[0_2px_0_var(--red)]">{sentence.slice(mark.start, mark.end)}</span>
      {sentence.slice(mark.end)}
    </>
  )
}
