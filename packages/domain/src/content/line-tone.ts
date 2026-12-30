import { hasKorean, takeApart } from './korean-text.js'

/**
 * Never in a sentence that is polite or formal in Korean. Without the words that a polite person says too, or that have a
 * second meaning, such as kenapa, cuma and lagi.
 */
const CASUAL_WORDS = [
  ...['nggak', 'banget', 'ngapain', 'ngantuk', 'aku', 'gimana', 'gitu', 'gini', 'gak', 'ga', 'enggak', 'udah', 'aja', 'pengen'],
  ...['kalo', 'emang', 'kayak', 'makasih', 'ngomong', 'deh', 'dong'],
]
/** For 여러분, only when the Korean names such persons. "Kakak-kakaknya" is somebody's family. */
const GROUP_WORDS = /(?<![\p{L}-])(kakak|bapak|ibu)\s*[-‐‑]\s*\1(?!\p{L})/giu
const PERSONS =
  /언니|오빠|누나|선배|어머니|어머님|아버지|아버님|엄마|아빠|부모|아주머니|아저씨|할머니|할아버지|이모|삼촌|어르신|선생님|사장님|신사|숙녀|(?<![가-힣])형(?=$|[^가-힣]|님|들|이|은|을|아|도|과|의|에게|한테|하고)/

// In Korean an ending can follow a closing mark, as in '가자'라고. In "Jum'at" the mark is an apostrophe.
const QUOTES = /"[^"]*"|“[^”]*”|‘[^’]*’(?!\p{Script=Latin})|「[^」]*」|『[^』]*』|(?<![\p{L}\p{N}])'[^']*'(?!\p{Script=Latin})/gu
const LEFT_MARKS = /["“”‘「」『』]/

const SENTENCE_END = /[!?！？。…♪\n]+|\.+(?!\d)|~+(?=\s|$)/
/** They stand alone, and say nothing about the tone. */
const SOUNDS = /^(?:네|넵|예|와|우와|아|오|음|자|어머|아이고|하하|[ㄱ-ㆎ]+)$/
const isCall = (word: string) => word === '여러분' || /(?:씨|님)$/.test(word) || word.replace(PERSONS, '') === ''

/** A line without what somebody else says in it. Null when a mark is missing, so nobody knows who says what. */
function withoutQuotes(text: string): { rest: string; hasQuotes: boolean } | null {
  const rest = text.replace(QUOTES, ' ')
  return LEFT_MARKS.test(rest) ? null : { rest, hasQuotes: rest !== text }
}

/** What stands in the marks, when they are around the whole text. */
function openWholeQuote(text: string): string | null {
  const [quote, ...others] = text.match(QUOTES) ?? []
  return quote && others.length === 0 && !/[\p{L}\p{N}]/u.test(text.replace(quote, '')) ? quote.slice(1, -1) : null
}

function isPoliteEnd(word: string): boolean {
  if (/[요죠]$/.test(word) || word.endsWith('십시오')) {
    return true
  }
  // 갑니까 and 갑시다. (으)니까 is "because", and 마시다 is a verb.
  return /(?:니[다까]|시다)$/.test(word) && takeApart(word.at(-3) ?? '')?.final === 'ㅂ'
}

/** Null for a call or a sound alone, and for a sentence without Korean. */
function isPoliteSentence(sentence: string): boolean | null {
  const words = sentence
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    // "민수 씨" is one call.
    .replace(/\s+(?=(?:씨|님)(?![가-힣]))/g, '')
    .match(/[가-힣ㄱ-ㆎ]+/g)
  const said = (words ?? []).filter((word) => !SOUNDS.test(word))
  while (said.length > 0 && !isPoliteEnd(said.at(-1)!) && isCall(said.at(-1)!)) {
    said.pop()
  }
  return said.length === 0 ? null : isPoliteEnd(said.at(-1)!)
}

function isPolite(korean: string): boolean {
  const sentences = korean.split(SENTENCE_END).map(isPoliteSentence)
  return sentences.includes(true) && !sentences.includes(false)
}

/**
 * The words in the Indonesian of a line that do not fit its Korean. Empty when all is fine, or when it is not sure: a line
 * with a casual sentence is not checked for casual words. Words in quotation marks do not count.
 */
export function findRefusedWords(korean: string, indonesian: string): string[] {
  if (!hasKorean(korean)) {
    return []
  }
  // A talk has many lines that are one quotation. Then its own tone counts.
  const spoken = openWholeQuote(korean)
  const asked = withoutQuotes(spoken ?? korean)
  const written = withoutQuotes((spoken !== null && openWholeQuote(indonesian)) || indonesian)
  if (!asked || !written || (asked.hasQuotes && !written.hasQuotes)) {
    return []
  }

  // Not the end of a name, such as Insa-dong.
  const words: string[] = written.rest.toLowerCase().match(/(?<![\p{L}-])\p{L}+/gu) ?? []
  const casual = isPolite(asked.rest) ? CASUAL_WORDS.filter((word) => words.includes(word)) : []
  const group =
    asked.rest.includes('여러분') && !PERSONS.test(asked.rest)
      ? [...written.rest.matchAll(GROUP_WORDS)].map(([, word]) => `${word!.toLowerCase()}-${word!.toLowerCase()}`)
      : []
  return [...new Set([...casual, ...group])]
}
