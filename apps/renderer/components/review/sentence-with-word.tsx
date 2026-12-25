/** A normal line of Korean. The word has a red line under it. */
export function SentenceWithWord({ sentence, word }: { sentence: string; word: string }) {
  const start = sentence.indexOf(word)
  if (start === -1) {
    return sentence
  }

  return (
    <>
      {sentence.slice(0, start)}
      <span className="shadow-[0_2px_0_var(--red)]">{word}</span>
      {sentence.slice(start + word.length)}
    </>
  )
}
