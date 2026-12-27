import type { WordTiming } from './reading-audio.js'

/** One part of the speech, as the voice service reports it. */
export interface SpokenEvent {
  text: string
  startMs: number
  endMs: number
  isPunctuation: boolean
}

/** When the letters from `start` to `end` of a text are spoken. */
export interface SpokenRange {
  start: number
  end: number
  startMs: number
  endMs: number
}

const LETTER = /[\p{L}\p{N}]/u
/** A word cannot be spoken in less time than this. */
const SHORTEST_LETTER_MS = 120

/** The same sentence with other spaces is the same speech. */
export function normalizeSpeechText(text: string): string {
  return text.trim().replace(/\s+/g, ' ')
}

/**
 * Finds the letters that belong to each event. The events come in the order of the text,
 * so the search only goes forward and a repeated word gets its own place.
 */
export function locateSpokenWords(text: string, events: SpokenEvent[]): SpokenRange[] {
  const ranges: SpokenRange[] = []
  let cursor = 0

  for (const event of events) {
    const spoken = decodeEntities(event.text).trim()
    const start = spoken ? text.indexOf(spoken, cursor) : -1

    if (start === -1 || (event.isPunctuation && LETTER.test(text.slice(cursor, start)))) {
      continue
    }

    cursor = start + spoken.length
    if (!event.isPunctuation && event.endMs > event.startMs) {
      ranges.push({ start, end: cursor, startMs: event.startMs, endMs: event.endMs })
    }
  }

  return ranges
}

/** The service gives `&`, `<` and `>` back in the way they are written in XML. */
function decodeEntities(text: string): string {
  const characters: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }
  return text.replace(/&(lt|gt|quot|apos|amp);/g, (_, name: string) => characters[name]!)
}

/**
 * The time of each word of a sentence. Sometimes the service speaks a word but says no time for it. When both
 * neighbours have a time, the word is between them. `missing` counts the others, which are never guessed here.
 */
export function timeWords(
  sentence: string,
  tokens: Array<{ index: number; surface: string }>,
  ranges: SpokenRange[],
): { timings: WordTiming[]; missing: number } {
  const text = normalizeSpeechText(sentence)
  const words: Array<Omit<WordTiming, 'startMs' | 'endMs'> & { time: { startMs: number; endMs: number } | null }> = []
  let cursor = 0

  for (const token of tokens) {
    const surface = normalizeSpeechText(token.surface)
    const start = text.indexOf(surface, cursor)
    const parts = start === -1 ? [] : ranges.flatMap((range) => partOf(text, range, start, start + surface.length))
    if (start !== -1) {
      cursor = start + surface.length
    }

    if (parts.length > 0) {
      const time = {
        startMs: Math.min(...parts.map((part) => part.startMs)),
        endMs: Math.max(...parts.map((part) => part.endMs)),
      }
      words.push({ tokenIndex: token.index, surface: token.surface, time })
    } else if (LETTER.test(surface)) {
      words.push({ tokenIndex: token.index, surface: token.surface, time: null })
    }
  }

  const timings = words.flatMap(({ time, ...word }, index) => {
    const found = time ?? timeBetween(words[index - 1]?.time, words[index + 1]?.time, word.surface)
    return found ? [{ ...word, ...found }] : []
  })
  return { timings, missing: words.length - timings.length }
}

function timeBetween(
  before: { endMs: number } | null | undefined,
  after: { startMs: number } | null | undefined,
  surface: string,
): { startMs: number; endMs: number } | null {
  const shortest = Array.from(surface).length * SHORTEST_LETTER_MS
  return before && after && after.startMs - before.endMs >= shortest
    ? { startMs: before.endMs, endMs: after.startMs }
    : null
}

/** The time of the letters of a range that are in this word, divided by the number of letters. */
function partOf(text: string, range: SpokenRange, start: number, end: number): Array<{ startMs: number; endMs: number }> {
  const count = (from: number, to: number) =>
    Array.from(text.slice(from, Math.max(from, to))).filter((character) => LETTER.test(character)).length

  const from = Math.max(range.start, start)
  const to = Math.min(range.end, end)
  const inside = count(from, to)
  if (inside === 0) {
    return []
  }

  const all = count(range.start, range.end)
  const before = count(range.start, from)
  const at = (letters: number) => Math.round(range.startMs + ((range.endMs - range.startMs) * letters) / all)
  return [{ startMs: at(before), endMs: at(before + inside) }]
}
