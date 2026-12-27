import {
  wordsOfLine,
  type Breakdown,
  type BreakdownResult,
  type BreakdownRow,
  type BreakdownVerb,
  type BreakdownWord,
  type FactPiece,
  type KoreanPart,
  type LineToBreakDown,
  type Piece,
  type PieceKind,
} from './breakdown.js'
import { FACTS, isFactName, isKnownForm, type FactName } from './breakdown-facts.js'
import { isWrongLanguage, type MeaningLanguage } from './meaning-language.js'

type CheckedLine = Pick<LineToBreakDown, 'korean' | 'meaning'> & { language: MeaningLanguage }

export interface RefusedBreakdown {
  failedCheck: number
  /** Only check 9: the name that belongs to other forms. A name of the list, never a text of the line. */
  refusedFact?: FactName
}

/**
 * Looks at an answer of Claude. One mistake, and nothing of it is used: a wrong explanation would stay saved and teach
 * something wrong. The numbers are the ones of the spec. 0 is an answer in another form.
 */
export function checkBreakdown(line: CheckedLine, answer: unknown): BreakdownResult | RefusedBreakdown {
  try {
    const written = readAnswer(answer)
    if (!written) {
      return { isGood: false }
    }
    return {
      isGood: true,
      breakdown: check(line, written),
      isForExercise: written.exercise && written.verbs.length > 0,
    }
  } catch (error) {
    if (error instanceof FailedCheck) {
      return { failedCheck: error.number, ...(error.fact && { refusedFact: error.fact }) }
    }
    throw error
  }
}

class FailedCheck extends Error {
  constructor(
    readonly number: number,
    readonly fact?: FactName,
  ) {
    super(`Check ${number} failed.`)
  }
}

function must(condition: boolean, number: number): asserts condition {
  if (!condition) {
    throw new FailedCheck(number)
  }
}

/** Only letters and numbers count. */
const bare = (text: string) => text.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '')
/** The same, but the spaces stay: some endings and forms have two words. */
const bareWords = (text: string) => wordsOfLine(text).map(bare).join(' ')

function check({ korean, language, meaning }: CheckedLine, written: WrittenBreakdown) {
  const words = checkWords(korean, written.words)
  const verbs = checkVerbs(words, written.verbs)
  const rows = findKorean(words, verbs, written.rows)
  checkAllExplained(words, verbs, rows)
  checkMeaning(meaning, written.rows)
  written.rows.forEach(({ korean, missing, reason }) =>
    must(reason !== '' && (korean.length > 0) === (missing === null), 8),
  )
  const named = checkFacts(words, verbs)
  checkLanguage(written, language)

  return {
    ...named,
    rows: written.rows.map(
      ({ inMeaning, meaning, missing, reason }, index): BreakdownRow => ({
        meaning,
        isInMeaning: inMeaning,
        korean: rows[index]!.map(({ kind, pieces }) => ({ kind, pieces })),
        missing,
        reason,
      }),
    ),
    note: written.note || null,
  }
}

/** Checks 1 and 2: no letter is lost or new, and each particle fits the sound before it. */
function checkWords(korean: string, written: WrittenBreakdown['words']): BreakdownWord[] {
  const inLine = wordsOfLine(korean)
  must(written.length === inLine.length, 1)

  return inLine.map((text, index) => {
    const { pieces, text: name } = written[index]!
    must(bare(name) === bare(text) && pieces.map((piece) => bare(piece.text)).join('') === bare(text), 1)
    must(pieces.every((piece) => bare(piece.text) !== '') && pieces[0]?.kind === 'word', 1)
    pieces.forEach((piece, place) => {
      const before = pieces.slice(0, place).map((one) => bare(one.text)).join('')
      must(place === 0 || fitsSound(before, piece), 2)
    })
    return { text, pieces }
  })
}

const AFTER_CONSONANT = ['은', '이', '을', '과', '이랑', '으로']
const AFTER_VOWEL = ['는', '가', '를', '와', '랑']

function fitsSound(before: string, { kind, text }: Piece): boolean {
  const last = takeApart(before.at(-1)!)
  // Of a number or a Latin letter, nobody can see the sound.
  if (!last) {
    return true
  }
  const form = bare(text)
  if (form === '이에요') {
    return last.final !== ''
  }
  if (form === '예요') {
    return last.final === ''
  }
  // The 는 of 먹는 is an ending, and has other rules.
  if (kind !== 'particle') {
    return true
  }
  if (form === '로') {
    return last.final === '' || last.final === 'ㄹ'
  }
  return AFTER_CONSONANT.includes(form) ? last.final !== '' : AFTER_VOWEL.includes(form) ? last.final === '' : true
}

const VOWELS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']

/** The vowel and the final consonant of a syllable. Null when it is none. */
function takeApart(letter: string): { vowel: string; final: string } | null {
  const place = letter.charCodeAt(0) - 0xac00
  return place < 0 || place > 11_171
    ? null
    : { vowel: VOWELS[Math.floor(place / 28) % 21]!, final: FINALS[place % 28]! }
}

interface CheckedVerb extends BreakdownVerb {
  /** The words of the line that the last step has. Of 학생이에요, 이다 has only the end, and then it is none. */
  places: number[]
}

/** Checks 4 and 5: the steps go from the basic form to the form in the line, and each ending fits its step. */
function checkVerbs(words: BreakdownWord[], written: WrittenBreakdown['verbs']): CheckedVerb[] {
  return written.map(({ kind, steps }) => {
    const forms = steps.map(({ form }) => bareWords(form))
    const [basic = '', stem = ''] = forms
    must(steps.length > 1 && basic.length > 1 && basic.endsWith('다') && stem === basic.slice(0, -1), 4)
    const lengths = forms.slice(1).map((form) => bare(form).length)
    must(lengths.every((length, index) => index === 0 || length >= lengths[index - 1]!), 4)
    const places = findLastStep(words, basic, forms.at(-1)!)
    must(places !== null, 4)

    steps.slice(2).forEach(({ ending }, index) => must(endingFits(forms[index + 2]!, bareWords(ending)), 5))
    return {
      kind,
      places,
      steps: steps.map(({ ending, fact }, index) => ({
        form: forms[index]!,
        ending: index < 2 ? null : bareWords(ending),
        fact: index < 2 ? null : fact,
      })),
    }
  })
}

function findLastStep(words: BreakdownWord[], basic: string, last: string): number[] | null {
  const texts = words.map(({ text }) => bare(text))
  const places = new Set<number>()
  texts.forEach((_, from) => {
    for (let to = from; to < Math.min(from + 3, texts.length); to += 1) {
      const isHere = headsOf(words[to]!).some((head) => [...texts.slice(from, to), head].join(' ') === last)
      if (isHere) {
        Array.from({ length: to - from + 1 }, (_one, index) => places.add(from + index))
      }
    }
  })
  if (places.size > 0) {
    return [...places]
  }
  return basic === '이다' && texts.some((text) => text !== last && text.endsWith(last)) ? [] : null
}

/** The whole word, and the word without the particles at its end: 먹기 of 먹기가. */
function headsOf({ pieces }: BreakdownWord): string[] {
  const texts = pieces.map(({ text }) => bare(text))
  return pieces.flatMap((_, index) =>
    pieces.slice(index + 1).every(({ kind }) => kind === 'particle') ? [texts.slice(0, index + 1).join('')] : [],
  )
}

/**
 * The step ends with the ending, or the ending melts into a syllable: 가 and 았 are 갔. Then all after its first
 * syllable is the same, and the syllable where it melts has the same final consonant and a vowel that fits.
 */
function endingFits(form: string, ending: string): boolean {
  if (ending === '') {
    return false
  }
  if (form.endsWith(ending)) {
    return true
  }
  const melted = form.at(-ending.length)
  const syllable = melted === undefined ? null : takeApart(melted)
  if (!syllable || form.slice(form.length - ending.length + 1) !== ending.slice(1)) {
    return false
  }
  const first = ending[0]!
  // A consonant alone, such as the ㄹ of 할.
  if (syllable.final !== (takeApart(first)?.final ?? first)) {
    return false
  }
  if ('아았어었'.includes(first)) {
    const isBright = '아았'.includes(first)
    return 'ㅏㅘ'.includes(syllable.vowel) ? isBright : 'ㅓㅕㅝ'.includes(syllable.vowel) ? !isBright : true
  }
  return '여였'.includes(first) ? 'ㅕㅐ'.includes(syllable.vowel) : true
}

interface FoundPart extends KoreanPart {
  /** The number of the word in the line, for a word. */
  place: number | null
}

/** Check 3: all Korean of the rows is in the line, or in the steps. */
function findKorean(words: BreakdownWord[], verbs: CheckedVerb[], rows: WrittenBreakdown['rows']): FoundPart[][] {
  const used = new Set<number>()
  const pieces = words.flatMap((word) => word.pieces)
  const steps = verbs.flatMap((verb) => verb.steps)
  const alone = (text: string, kind: PieceKind | 'basic', isThere: boolean): FoundPart => {
    must(isThere, 3)
    return { kind, place: null, pieces: [{ text, kind: kind === 'basic' ? 'word' : kind }] }
  }

  return rows.map(({ korean }) =>
    korean.map(({ kind, text }): FoundPart => {
      const form = bareWords(text)
      switch (kind) {
        case 'basic':
          return alone(form, kind, verbs.some((verb) => verb.steps[0]!.form === form))
        case 'ending':
          return alone(
            form,
            kind,
            form !== '' &&
              (pieces.some((piece) => piece.kind === kind && bare(piece.text) === form) ||
                steps.some(({ ending }) => ending === form)),
          )
        case 'particle':
          return alone(form, kind, pieces.some((piece) => piece.kind === kind && bare(piece.text) === form))
        case 'word': {
          const found = findWord(words, form, used)
          must(found !== null, 3)
          used.add(found.place)
          return { kind, ...found }
        }
      }
    }),
  )
}

/** The whole word, or its first pieces. A word that no row has yet comes first. */
function findWord(words: BreakdownWord[], text: string, used: Set<number>): { place: number; pieces: Piece[] } | null {
  const found = words.flatMap((word, place) =>
    word.pieces.flatMap((_, index) => {
      const pieces = word.pieces.slice(0, index + 1)
      return pieces.map((piece) => bare(piece.text)).join('') === text
        ? [{ place, pieces: pieces.map(({ kind, text }) => ({ text, kind })), isWhole: index === word.pieces.length - 1 }]
        : []
    }),
  )
  const best =
    found.find(({ isWhole, place }) => isWhole && !used.has(place)) ??
    found.find(({ place }) => !used.has(place)) ??
    found.find(({ isWhole }) => isWhole) ??
    found[0]
  return best ? { place: best.place, pieces: best.pieces } : null
}

/** Check 6: each word is explained, and each particle of a noun, beside its word or alone. Both is double, not wrong. */
function checkAllExplained(words: BreakdownWord[], verbs: CheckedVerb[], rows: FoundPart[][]) {
  const parts = rows.flat()
  const inSteps = new Set(verbs.flatMap(({ places }) => places))
  /** The same word can stand in the line two times, and one row is enough for both. */
  const partsOf = ({ text }: BreakdownWord) => parts.filter(({ place }) => place !== null && words[place]!.text === text)

  words.forEach((word, place) => must(inSteps.has(place) || partsOf(word).length > 0, 6))

  const particlesOf = ({ pieces }: { pieces: Piece[] }) =>
    pieces.filter(({ kind }) => kind === 'particle').map(({ text }) => bare(text))
  const countAlone = (particle: string) =>
    parts.filter(({ kind, pieces }) => kind === 'particle' && bare(pieces[0]!.text) === particle).length

  for (const particle of new Set(words.flatMap(particlesOf))) {
    const having = words.flatMap((word, place) => (particlesOf(word).includes(particle) ? [{ place, word }] : []))
    // Behind a verb form, such as 먹기만, a row for it is allowed and not needed.
    const needed = having.filter(
      ({ place, word }) => !inSteps.has(place) && !partsOf(word).some((part) => particlesOf(part).includes(particle)),
    ).length
    must(countAlone(particle) >= needed && countAlone(particle) <= having.length, 6)
  }
}

/** Check 7: the words without brackets are exactly the meaning, and no word with brackets is in it. */
function checkMeaning(meaning: string, rows: WrittenBreakdown['rows']) {
  const join = (text: string) => bare(text).toLowerCase()
  must(rows.every((row) => join(row.meaning) !== ''), 7)
  must(rows.map((row) => (row.inMeaning ? join(row.meaning) : '')).join('') === join(meaning), 7)
  const spaced = (text: string) => ` ${bareWords(text).toLowerCase()} `
  must(rows.every((row) => row.inMeaning || !spaced(meaning).includes(spaced(row.meaning))), 7)
}

/**
 * Check 9: a form of the list has only the names of the list. Another one means that the reason can be wrong too. A form
 * that is not in the list, such as 으론 or 자, loses its name: Claude found one that is near, and there is none.
 */
function checkFacts(words: BreakdownWord[], verbs: CheckedVerb[]): Pick<Breakdown, 'words' | 'verbs'> {
  const nameOf = ({ fact, kind, text }: FactPiece, before = '', next?: BreakdownWord): FactName | null => {
    const form = bareWords(text)
    if (fact === null) {
      return null
    }
    const forms: readonly string[] = FACTS[fact].kind === kind ? FACTS[fact].forms : []
    // A form such as 고 싶 has two words, and the cut has only its first half as a piece: 있고, with 싶어요 behind it.
    const isFirstHalf = next && forms.some((one) => one.includes(' ') && `${form} ${bare(next.text)}`.startsWith(one))
    // And 거예요 is one form, but its word is cut into 거 + 예요.
    const isLastPart = before !== '' && forms.includes(bare(before) + form)
    if (forms.includes(form) || isFirstHalf || isLastPart) {
      return fact
    }
    if (isKnownForm(kind, form)) {
      throw new FailedCheck(9, fact)
    }
    return null
  }

  return {
    words: words.map(({ pieces, text }, place) => ({
      text,
      pieces: pieces.map((piece, index) => ({
        ...piece,
        fact: nameOf(
          piece,
          pieces.slice(0, index).map((one) => one.text).join(''),
          index === pieces.length - 1 ? words[place + 1] : undefined,
        ),
      })),
    })),
    verbs: verbs.map(({ kind, steps }) => ({
      kind,
      steps: steps.map((step) => ({ ...step, fact: nameOf({ fact: step.fact, kind: 'ending', text: step.ending ?? '' }) })),
    })),
  }
}

/** Check 10. */
function checkLanguage({ note, rows }: WrittenBreakdown, language: MeaningLanguage) {
  const texts = [...rows.map(({ reason }) => reason), ...(note ? [note] : [])]
  must([...texts, texts.join(' ')].every((text) => !isWrongLanguage(text, language)), 10)
  must(rows.every(({ meaning }) => /[A-Za-z0-9]/.test(meaning)), 10)
}

/** An answer in the right form. Nothing in it is checked. */
interface WrittenBreakdown {
  words: Array<{ text: string; pieces: FactPiece[] }>
  verbs: Array<{ kind: 'verb' | 'adjective'; steps: Array<{ form: string; ending: string; fact: FactName | null }> }>
  rows: Array<{
    meaning: string
    inMeaning: boolean
    korean: Array<{ kind: PieceKind | 'basic'; text: string }>
    missing: 'left-out' | 'not-there' | null
    reason: string
  }>
  note: string
  exercise: boolean
}

/** Null when Claude says that there is nothing to break down. */
function readAnswer(answer: unknown): WrittenBreakdown | null {
  const fields = readObject(answer)
  if (!readYesNo(fields.good)) {
    return null
  }
  return {
    words: readList(fields.words, ({ pieces, text }) => ({
      text: readText(text),
      pieces: readList(pieces, ({ fact, kind, text }) => ({
        text: readText(text),
        kind: readOne(kind, ['word', 'particle', 'ending']),
        fact: readFact(fact),
      })),
    })),
    verbs: readList(fields.verbs, ({ kind, steps }) => ({
      kind: readOne(kind, ['verb', 'adjective']),
      steps: readList(steps, ({ ending, fact, form }) => ({
        form: readText(form),
        ending: readText(ending),
        fact: readFact(fact),
      })),
    })),
    rows: readList(fields.rows, ({ inMeaning, korean, meaning, missing, reason }) => {
      const why = readOne(missing, ['no', 'left-out', 'not-there'])
      return {
        meaning: readText(meaning),
        inMeaning: readYesNo(inMeaning),
        korean: readList(korean, ({ kind, text }) => ({
          kind: readOne(kind, ['word', 'basic', 'ending', 'particle']),
          text: readText(text),
        })),
        missing: why === 'no' ? null : why,
        reason: readText(reason),
      }
    }),
    note: readText(fields.note),
    exercise: readYesNo(fields.exercise),
  }
}

function readObject(value: unknown): Record<string, unknown> {
  must(typeof value === 'object' && value !== null && !Array.isArray(value), 0)
  return value as Record<string, unknown>
}

function readList<Item>(value: unknown, read: (item: Record<string, unknown>) => Item): Item[] {
  must(Array.isArray(value), 0)
  return value.map((item) => read(readObject(item)))
}

function readText(value: unknown): string {
  must(typeof value === 'string', 0)
  return value.normalize('NFC').replace(/\s+/g, ' ').trim()
}

function readYesNo(value: unknown): boolean {
  must(typeof value === 'boolean', 0)
  return value
}

function readOne<Choice extends string>(value: unknown, choices: readonly Choice[]): Choice {
  must(choices.includes(value as Choice), 0)
  return value as Choice
}

function readFact(value: unknown): FactName | null {
  must(value === 'none' || isFactName(value), 0)
  return value === 'none' ? null : value
}
