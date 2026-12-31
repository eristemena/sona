import { splitKoreanArticleSentences } from '@sona/domain/content/sentence-splitter'
import type { LineChanges } from '@sona/domain/content/edited-lines'

import { getPartName } from './content-library-filters'

/** A number stays in one row with its word. */
const count = (number: number, word: string) => `${number}\u00a0${word}`

interface ChangesText {
  text: string
  /** What stays. A low window has no room for it. */
  rest?: string
  /** Nothing to save in the text. */
  isSoft?: true
}

/** "3 lines changed, 2 new, 1 deleted. 1 space added." and "13 stay as they are." */
export function describeChanges(changes: LineChanges, { isSong }: { isSong: boolean }): ChangesText {
  const { added, changed, deleted, moved, same, spacesAdded, spacesRemoved } = changes
  if (same + moved + changed + added === 0) {
    return { text: `Add at least one ${getPartName({ isSong })}. Then you can save.`, isSoft: true }
  }

  const parts: string[] = []
  const add = (number: number, word: string, isWordFirst = false) => {
    if (number > 0) {
      const name = getPartName({ isSong }, number)
      const first = isWordFirst ? `${count(number, word)} ${name}` : `${count(number, name)} ${word}`
      parts.push(parts.length > 0 ? count(number, word) : first)
    }
  }
  add(changed, 'changed')
  add(added, 'new', true)
  add(deleted, 'deleted')
  add(moved, 'moved')

  const spaces: string[] = []
  if (spacesAdded > 0) {
    spaces.push(`${count(spacesAdded, spacesAdded === 1 ? 'space' : 'spaces')} added`)
  }
  if (spacesRemoved > 0) {
    const word = spaces.length > 0 ? 'removed' : `${spacesRemoved === 1 ? 'space' : 'spaces'} removed`
    spaces.push(count(spacesRemoved, word))
  }

  const texts = [parts, spaces].filter(({ length }) => length > 0).map((list) => `${list.join(', ')}.`)
  if (texts.length === 0) {
    return { text: 'The text is the same as before.', isSoft: true }
  }

  const text = texts.join(' ')
  if (same > 0) {
    return { text, rest: same === 1 ? `${count(1, 'stays')} as it is.` : `${count(same, 'stay')} as they are.` }
  }
  return changed === 0 ? { text, rest: `No old ${getPartName({ isSong })} stays.` } : { text }
}

/** A row of the field with more than one sentence. */
export interface LongLine {
  /** Its number beside the field. */
  number: number
  /** Its sentences. */
  count: number
}

/** The sentences of one row, cut as in "Paste Korean text". */
export const cutLine = splitKoreanArticleSentences

/** "Line 4 has 3 sentences." */
export function describeLongLines(lines: LongLine[]): string {
  const [first] = lines
  if (lines.length === 1) {
    return `Line\u00a0${first!.number} has ${count(first!.count, 'sentences')}.`
  }
  if (lines.length > 3) {
    return `${count(lines.length, 'lines')} have more than one sentence.`
  }
  const numbers = lines.map(({ number }) => number)
  return `Lines ${numbers.slice(0, -1).join(', ')} and\u00a0${numbers.at(-1)} have more than one sentence.`
}

/** "Line 4 is now 3 lines." */
export function describeCut(lines: LongLine[]): string {
  const now = count(lines.reduce((sum, line) => sum + line.count, 0), 'lines')
  return lines.length === 1
    ? `Line\u00a0${lines[0]!.number} is now ${now}.`
    : `${count(lines.length, 'lines')} are now ${now}.`
}
