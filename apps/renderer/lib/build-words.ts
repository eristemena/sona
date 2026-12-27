/** The words of one line on the paper. A word is known by its number in the mixed order, which never changes. */
export interface Words {
  /** In the mixed order. */
  tray: string[]
  /** Which word stands on each place of the line. */
  places: Array<number | null>
  /** So many words from the start are written, and cannot go back. */
  kept: number
  /** The other words on the paper, in the order of the taps. */
  taps: number[]
}

export function startWords(right: string[], random: () => number = Math.random): Words {
  return { tray: mix(right, random), places: right.map(() => null), kept: 0, taps: [] }
}

/** By chance, but never the right order, also not by the text of two equal words. */
function mix(right: string[], random: () => number): string[] {
  const words = [...right]
  for (let last = words.length - 1; last > 0; last -= 1) {
    swap(words, last, Math.floor(random() * (last + 1)))
  }
  if (words.every((word, index) => word === right[index])) {
    const first = words.findIndex((word, index) => word !== words[index + 1])
    swap(words, first, first + 1)
  }
  return words
}

function swap(words: string[], one: number, other: number) {
  ;[words[one], words[other]] = [words[other]!, words[one]!]
}

export const isFull = ({ places }: Words) => !places.includes(null)

/** On the first free place. */
export function place(words: Words, number: number): Words {
  const free = words.places.indexOf(null)
  return free === -1 || !(number in words.tray) || words.places.includes(number)
    ? words
    : { ...words, places: words.places.with(free, number), taps: [...words.taps, number] }
}

/** Its place stays free, so the words after it do not move. */
export function takeBack(words: Words, number: number): Words {
  return words.taps.includes(number)
    ? {
        ...words,
        places: words.places.with(words.places.indexOf(number), null),
        taps: words.taps.filter((tap) => tap !== number),
      }
    : words
}

export function takeBackLast(words: Words): Words {
  const last = words.taps.at(-1)
  return last === undefined ? words : takeBack(words, last)
}

/** The words that are right from the start stay. All others go back. */
export function checkOrder(words: Words, right: string[]): { words: Words; isRight: boolean } {
  const kept = countRight(words, right)
  return {
    words: { ...words, kept, places: words.places.map((number, index) => (index < kept ? number : null)), taps: [] },
    isRight: kept === right.length,
  }
}

/** The right word on the first place that is not right. Null when all of them are. */
export function nextWord(words: Words, right: string[]): Words | null {
  const at = countRight(words, right)
  if (at === right.length) {
    return null
  }

  const copies = words.tray.flatMap((text, number) => (text === right[at] ? [number] : []))
  // A copy that is not on the paper, so that nothing there moves.
  const number =
    copies.find((copy) => !words.places.includes(copy)) ?? copies.find((copy) => words.places.indexOf(copy) > at)!
  const places = words.places.map((other, index) => (index === at ? number : other === number ? null : other))
  return {
    ...words,
    places,
    kept: at + 1,
    taps: words.taps.filter((tap) => places.indexOf(tap) > at),
  }
}

function countRight({ places, tray }: Words, right: string[]): number {
  const wrong = right.findIndex((text, index) => places[index] === null || tray[places[index]!] !== text)
  return wrong === -1 ? right.length : wrong
}
