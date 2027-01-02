import { takeApart } from './korean-text.js'
import { canBeStem, guessVerbs, isFormOf } from './verb-forms.js'
import type { WordKind } from './word-type.js'

/** A line of a lesson, with its number there and its saved translation. */
export interface SearchLine {
  lessonId: string
  number: number
  korean: string
  text: string | null
}

/** A basic form that Sona knows already, from a card or a word that was looked up. */
export interface KnownWord {
  word: string
  basicForm: string
  kind: WordKind
  /** The lines where this answer was made. */
  lines: Array<Pick<SearchLine, 'lessonId' | 'number'>>
}

export interface FoundMark {
  start: number
  end: number
}

export interface FoundLine extends SearchLine {
  /** Where the words stand in `korean`. */
  marks: FoundMark[]
  /** So many times in this lesson. */
  times: number
}

interface LineWord {
  /** In one Unicode form, and Latin letters small. */
  text: string
  written: string
  start: number
}

/** One way to read a typed word. */
interface Reading {
  name: string
  kind: 'noun' | 'verb' | 'exact'
}

const list = (words: string) => words.split(/\s+/)

// ---------- the words of a text ----------

const LATIN = '\\p{Script=Latin}'
/** 3시에 is two words, and K-pop is one. In coffee를 the particle belongs to the word. */
const WORD = new RegExp(`\\p{N}+|[\\p{L}\\p{M}]+(?:(?<=${LATIN})[-'’](?=${LATIN})[\\p{L}\\p{M}]+)*`, 'gu')

const same = (text: string) => text.normalize('NFC').toLowerCase()

const wordsOf = (text: string): LineWord[] =>
  [...text.matchAll(WORD)].map(({ 0: written, index }) => ({ text: same(written), written, start: index }))

/** How many letters of the text as it is written these first letters take. */
function writtenLength(written: string, letters: number): number {
  const whole = written.normalize('NFC')
  return whole === written ? letters : letters >= whole.length ? written.length : whole.slice(0, letters).normalize('NFD').length
}

// ---------- nouns ----------

const AFTER_ANY = list(
  `의 에 에는 에도 에만 에서 에서는 에서도 에서만 에서의 에게 에게는 에게도 에게서 한테 한테는 한테도 한테서 께 께서 께서는 도 만 만은
  만이 만을 만의 부터 부터는 까지 까지는 까지도 까지만 보다 보다는 보다도 처럼 처럼은 마다 밖에 조차 뿐 뿐만 뿐이야 만큼 만큼은
  만큼이나 같이 대로 쯤 씩 하고 하고는 하고도 요 들 들이 들은 들을 들도 들의 들에게 들과 들만 들이랑 님 님이 님은 님을`,
)
/** With 이다. */
const AFTER_ANY_IDA = list(
  `입니다 입니까 이다 이고 이고요 인 인데 인데요 인데도 인지 인지도 인가 인가요 일 일까 일까요 일거야 일지도 이지 이지만 이죠 이면
  이니 이니까 이네 이네요 이라 이라고 이라도 이라면 이라는 이라서 이란 이었 이었다 이었던 이었어 이었어요 이었는데 이었고 이었지
  이었지만 이었습니다 이며 이자 이요 이든 이든지 이나 이거든 이거든요 이잖아 이잖아요 이던 이야 이에요 이예요 이랑 이랑은 이랑도`,
)
const AFTER_CONSONANT = list('은 이 을 과 과는 과의 과도 아 이여')
const AFTER_VOWEL = list(
  `는 가 를 와 와는 와의 와도 랑 랑은 랑도 예요 에요 였 였다 였던 였어 였어요 였는데 였고 였지 였지만 였습니다 야 여 나 라 라고 라도 라면
  라는 라서 란 지 지만 죠 네 네요 면 니까 고 고요 든 든지`,
)
const WITH_EURO = list('으로 으로는 으로도 으로만 으로의 으로부터 으로서 으로써')
const WITH_RO = list('로 로는 로도 로만 로의 로부터 로서 로써')

const ENDS = {
  consonant: new Set([...AFTER_ANY, ...AFTER_ANY_IDA, ...AFTER_CONSONANT, ...WITH_EURO]),
  /** 연필로 */
  rieul: new Set([...AFTER_ANY, ...AFTER_ANY_IDA, ...AFTER_CONSONANT, ...WITH_RO]),
  vowel: new Set([...AFTER_ANY, ...AFTER_ANY_IDA, ...AFTER_VOWEL, ...WITH_RO]),
}
/** Nobody can see how a number or a Latin word sounds. */
const ALL_ENDS = new Set([...ENDS.consonant, ...ENDS.vowel])

function endsAfter(noun: string): Set<string> {
  const letters = takeApart(noun.at(-1)!)
  return !letters ? ALL_ENDS : letters.final === '' ? ENDS.vowel : letters.final === 'ㄹ' ? ENDS.rieul : ENDS.consonant
}

/** They look like a noun with an ending, but are another word. */
const OWN_WORDS = new Set(list('만화가 정치가 제주도 경기도 지하도 만족도 신뢰도 수학과 과학과 고양이'))

/** Short words that change themselves. */
const CHANGED: Record<string, string[]> = {
  나: list('내 내가 난 날'),
  너: list('네 네가 니가 넌 널'),
  저: list('제 제가 전 절'),
  누구: list('누가 누군 누굴'),
  거: list('게 건 걸'),
  것: list('거 건 걸 게 거야 거예요 거에요'),
  이거: list('이건 이걸 이게'),
  그거: list('그건 그걸 그게'),
  저거: list('저건 저걸 저게'),
  이것: list('이거 이건 이걸 이게'),
  그것: list('그거 그건 그걸 그게'),
  저것: list('저거 저건 저걸 저게'),
  무엇: list('뭐 뭘 뭔 뭐가 뭐를 뭐야 뭐예요'),
  뭐: list('뭘 뭔'),
}

/** 영활 is 영화 with ㄹ. One syllable would fit too much: 물 is no 무. */
function hasOnlyFinalAdded(word: string, noun: string): boolean {
  const [last, first] = [takeApart(word.at(-1)!), takeApart(noun.at(-1)!)]
  return (
    noun.length > 1 &&
    word.length === noun.length &&
    word.slice(0, -1) === noun.slice(0, -1) &&
    first?.final === '' &&
    (last?.final === 'ㄴ' || last?.final === 'ㄹ') &&
    last.start === first.start &&
    last.vowel === first.vowel
  )
}

/** How many letters of the word are this noun. 0 when it is another word. */
function nounLength(noun: string, word: string): number {
  if (word === noun) {
    return noun.length
  }
  if (word.startsWith(noun)) {
    return !OWN_WORDS.has(word) && endsAfter(noun).has(word.slice(noun.length)) ? noun.length : 0
  }
  return CHANGED[noun]?.includes(word) || hasOnlyFinalAdded(word, noun) ? word.length : 0
}

/** The nouns that a word can be, the longest first. */
const guessNouns = (word: string): string[] =>
  Array.from({ length: word.length - 1 }, (_, index) => word.slice(0, word.length - 1 - index)).filter(
    (noun) => nounLength(noun, word) > 0,
  )

/** 공부 in 공부해요. */
const isNounWithHada = (noun: string, word: string) =>
  noun.length > 1 && word.length > noun.length && word.startsWith(noun) && isFormOf(`${noun}하다`, word)

// ---------- words that only look like a verb ----------

/**
 * 사실 (actually) is also a rare form of 살다, and 안 (not) of 알다. Only a lookup makes them that verb. Words with two common
 * meanings are not here: 사고 is an accident and "buy and", 가지 is a kind and "do not go", and 잘 is "well" and "when I sleep".
 */
const NO_VERB_FORMS = list(
  `사실 자신 대신 거실 사진 편지 남자 나라 하나 하지만 그리고 가게 감기 바람 기름 피자 피곤 실수 절대 적어도 나름 내가 나는 저는
  안 참 전 날 돈 문 팔 딸 땀 봄`,
)

/** 팔고 stays of 팔다, because that verb begins with the word. 하나요 is a common question with 하다. */
const onlyLooksLike = (verb: string, word: string) =>
  word !== '하나요' && NO_VERB_FORMS.some((own) => !verb.startsWith(own) && nounLength(own, word) > 0)

const isFormOfVerb = (verb: string, word: string) => isFormOf(verb, word) && !onlyLooksLike(verb, word)

// ---------- all lines ----------

/** All lines, ready for many searches. */
export class LineIndex {
  /** Each different word, with its lines. */
  readonly words = new Map<string, number[]>()
  /** The same words by the first consonant, which never changes in a verb. */
  private readonly byStart = new Map<string, string[]>()
  private readonly lineWords: LineWord[][]
  private readonly knownForms = new Map<string, Set<string>>()
  private readonly knownInLine = new Map<string, Set<string>>()
  readonly kinds = new Map<string, 'noun' | 'verb'>()

  constructor(
    readonly lines: SearchLine[],
    known: KnownWord[],
  ) {
    this.lineWords = lines.map(({ korean }) => wordsOf(korean))
    this.lineWords.forEach((words, index) => {
      for (const text of new Set(words.map((word) => word.text))) {
        const places = this.words.get(text)
        if (places) {
          places.push(index)
        } else {
          this.words.set(text, [index])
          const start = startOf(text)
          this.byStart.set(start, [...(this.byStart.get(start) ?? []), text])
        }
      }
    })
    known.forEach((word) => this.learn(word))
  }

  learn({ basicForm, kind, lines, word }: KnownWord) {
    const [text, form] = [same(word), same(basicForm)]
    this.kinds.set(form, kind === 'verb' || kind === 'adjective' ? 'verb' : 'noun')
    addTo(this.knownForms, text, form)
    lines.forEach((line) => addTo(this.knownInLine, inLine(line, text), form))
  }

  wordsOfLine(index: number): LineWord[] {
    return this.lineWords[index]!
  }

  /** What Sona knows about this word, best from this very line. */
  knownFormsOf(text: string, line?: Pick<SearchLine, 'lessonId' | 'number'>): Set<string> | undefined {
    return (line && this.knownInLine.get(inLine(line, text))) ?? this.knownForms.get(text)
  }

  wordsLike(text: string): string[] {
    return this.byStart.get(startOf(text)) ?? []
  }
}

const startOf = (text: string) => takeApart(text[0]!)?.start ?? text[0]!
const inLine = ({ lessonId, number }: Pick<SearchLine, 'lessonId' | 'number'>, text: string) => `${lessonId} ${number} ${text}`
function addTo(map: Map<string, Set<string>>, key: string, value: string) {
  map.set(key, (map.get(key) ?? new Set()).add(value))
}

// ---------- is it this word? ----------

/** By the rule alone. How many letters of the word get the mark. */
function lengthByRule({ kind, name }: Reading, word: string): number {
  if (kind === 'exact') {
    return word === name ? word.length : 0
  }
  if (kind === 'verb') {
    return isFormOfVerb(name, word) ? word.length : 0
  }
  return nounLength(name, word) || (isNounWithHada(name, word) ? name.length : 0)
}

/** What Sona knows decides first. */
function lengthOf(reading: Reading, word: string, index: LineIndex, line?: SearchLine): number {
  const { kind, name } = reading
  const known = kind === 'exact' ? undefined : index.knownFormsOf(word, line)
  if (known) {
    if (known.has(name)) {
      return kind === 'verb' || !word.startsWith(name) ? word.length : name.length
    }
    return kind === 'noun' && known.has(`${name}하다`) && isNounWithHada(name, word) ? name.length : 0
  }
  const length = lengthByRule(reading, word)
  if (kind === 'noun' && length > 0 && hasOnlyFinalAdded(word, name) && !isNounInLessons(name, index)) {
    // 우사 is on the way to 우산, and no noun.
    return 0
  }
  return length > 0 && kind !== 'exact' && isOfLongerWord(reading, word, index) ? 0 : length
}

const isNounInLessons = (noun: string, index: LineIndex) =>
  index.kinds.has(noun) || index.wordsLike(noun).some((word) => word.startsWith(noun) && nounLength(noun, word) > 0)

/** 들어가요 is of 들어가다 when Sona knows that verb, and not of 듣다. */
function isOfLongerWord({ kind, name }: Reading, word: string, index: LineIndex): boolean {
  for (const [other, otherKind] of index.kinds) {
    if (
      other.length > name.length &&
      startOf(other) === startOf(name) &&
      !(kind === 'noun' && other === `${name}하다`) &&
      lengthByRule({ kind: otherKind, name: other }, word) > 0
    ) {
      return true
    }
  }
  return false
}

// ---------- which word did the learner type? ----------

/** Clear signs of a noun, and of a verb. */
const CLEAR_NOUN_ENDS = new Set(list('을 를 에서 에게 한테 까지 부터 처럼 으로 입니다 이에요 예요 에는 에도 에 의 은 과 와'))
const CLEAR_VERB = /(?:[어아해여워]요|[었았했였렸졌갔왔봤됐셨]\S*|니다|세요|지만|는데|면|고|서)$/
/** 우산이라고 is 우산 with 이다, and no verb 우산이다. But these are verbs. */
const ENDS_IN_I = list('보이 먹이 쌓이 붙이 움직이 줄이 높이 속이 죽이 들이 모이 놓이 섞이 쓰이 숙이 끓이 기울이 망설이 반짝이 끄덕이')
/** What a verb can have here too: 먹다가, 먹다고. */
const ENDS_OF_DA = new Set(list('가 는 고 면 니'))
const NOUNS_IN_DA = new Set(list('바다 소다 판다 베란다 캐나다 수다'))

interface Guess extends Reading {
  /** The other words that it explains. */
  explains: Set<string>
}

const MOST_NAMES = 2

/** The basic forms that Sona looks for. Two at most, or else only the word as it is typed. */
function readWord(word: string, index: LineIndex): Reading[] {
  const exact: Reading[] = [{ name: word, kind: 'exact' }]
  const limited = (readings: Reading[]) => (readings.length === 0 || readings.length > MOST_NAMES ? exact : readings)
  const toReading = (name: string): Reading => ({ name, kind: index.kinds.get(name)! })

  const known = index.knownFormsOf(word)
  if (known) {
    return limited([...known].map(toReading))
  }
  if (index.kinds.has(word)) {
    return [toReading(word)]
  }
  if (!takeApart(word[0]!)) {
    const nouns = guessNouns(word).filter((noun) => !/[가-힣]$/.test(noun))
    return [{ name: nouns[0] ?? word, kind: 'noun' }]
  }
  if (word.length > 1 && word.endsWith('다') && canBeStem(word.slice(0, -1))) {
    return [{ name: word, kind: isNounInDa(word, index) ? 'noun' : 'verb' }]
  }

  // One syllable needs a clear particle: 종이 can be paper.
  const isClear = (noun: string) =>
    CLEAR_NOUN_ENDS.has(word.slice(noun.length)) || (noun.length > 1 && NO_VERB_FORMS.includes(noun))
  const nouns = [word, ...guessNouns(word).filter((noun) => noun.length > 1 || isClear(noun) || index.kinds.get(noun) === 'noun')]
  const isNounWithIda = (verb: string) =>
    verb.at(-2) === '이' && nouns.includes(verb.slice(0, -2)) && !ENDS_IN_I.some((stem) => verb.endsWith(`${stem}다`)) && !index.kinds.has(verb)
  let guesses: Guess[] = [
    ...nouns.map((name) => ({ name, kind: 'noun' as const })),
    ...guessVerbs(word)
      .filter((verb) => !isNounWithIda(verb) && !onlyLooksLike(verb, word))
      .map((name) => ({ name, kind: 'verb' as const })),
  ].map((reading) => ({ ...reading, explains: explainedBy(reading, word, index) }))

  const sure = guesses.filter(({ kind, name }) => name !== word && index.kinds.get(name) === kind)
  const longSure = sure.filter(({ name }) => name.length > 2)
  if (sure.length > 0) {
    guesses = sure.length > 1 && longSure.length > 0 ? longSure : sure
  }
  guesses = guesses.filter((guess) => !guesses.some((other) => other !== guess && explainsMore(other, guess)))
  if (sure.length > 0) {
    return limited(guesses)
  }

  const isClearNoun = nouns.some((noun) => noun !== word && isClear(noun))
  const isClearVerb = CLEAR_VERB.test(word)
  const of = (kind: Reading['kind']) => guesses.filter((guess) => guess.kind === kind)
  const most = (kind: Reading['kind']) => Math.max(0, ...of(kind).map(({ explains }) => explains.size))
  const [nounProof, verbProof] = [most('noun'), most('verb')]

  if (nounProof > 0 && (nounProof >= verbProof || isClearNoun) && !(isClearVerb && verbProof > 0)) {
    return [of('noun').find(({ explains }) => explains.size > 0)!]
  }
  if (verbProof > 0 && (isClearVerb || !isClearNoun)) {
    return limited(of('verb').filter(({ explains }) => explains.size > 0))
  }
  if (isClearVerb && of('verb').length > 0) {
    return limited(of('verb'))
  }
  const noun = isClearNoun && word.length > 2 ? of('noun').find(({ name }) => name !== word) : undefined
  return noun ? [noun] : exact
}

function explainedBy(reading: Reading, word: string, index: LineIndex): Set<string> {
  const words = index
    .wordsLike(reading.name)
    .filter((other) => other !== word && lengthOf(reading, other, index) > 0 && !(reading.kind === 'verb' && isClearlyNoun(other, index)))
  return new Set(words)
}

/** 우산을 is there too, so 우산 is no proof of a verb 우사다. */
const isClearlyNoun = (word: string, index: LineIndex) =>
  index.wordsLike(word).some((other) => other.startsWith(word) && CLEAR_NOUN_ENDS.has(other.slice(word.length)))

const explainsMore = (one: Guess, other: Guess) =>
  one.explains.size > other.explains.size && [...other.explains].every((word) => one.explains.has(word))

/** 바다에서 shows that it is a noun. Most words with this end are verbs. */
const isNounInDa = (word: string, index: LineIndex) =>
  NOUNS_IN_DA.has(word) ||
  index.wordsLike(word).some((other) => other !== word && nounLength(word, other) > 0 && !ENDS_OF_DA.has(other.slice(word.length)))

// ---------- the search ----------

export interface WordSearch {
  /** For the title: one name, or two. */
  names: string[]
  /** One for each typed word, which must stand next to each other. */
  words: Reading[][]
}

/** Null when there is no word in it. */
export function readSearch(typed: string, index: LineIndex): WordSearch | null {
  const words = wordsOf(typed).map(({ text }) => text)
  if (words.length === 0) {
    return null
  }
  const readings = words.map((word) => readWord(word, index))
  return {
    words: readings,
    names:
      readings.length === 1
        ? // As it is typed, also with big letters.
          readings[0]!.map(({ kind, name }) => (kind === 'verb' ? name : writtenAs(typed, name)))
        : [typed.normalize('NFC').trim().replace(/\s+/g, ' ')],
  }
}

function writtenAs(typed: string, name: string): string {
  const text = typed.normalize('NFC')
  const at = text.toLowerCase().indexOf(name)
  return at === -1 ? name : text.slice(at, at + name.length)
}

/** The places of the words in a text, such as the name of a lesson. */
export const findMarks = (korean: string, search: WordSearch, index: LineIndex): FoundMark[] =>
  marksIn(wordsOf(korean), search, index)

function marksIn(words: LineWord[], search: WordSearch, index: LineIndex, line?: SearchLine): FoundMark[] {
  const marks: FoundMark[] = []
  for (let first = 0; first + search.words.length <= words.length; first += 1) {
    const found: FoundMark[] = []
    for (const [place, readings] of search.words.entries()) {
      const { start, text, written } = words[first + place]!
      const length = Math.max(...readings.map((reading) => lengthOf(reading, text, index, line)))
      if (length === 0) {
        break
      }
      found.push({ start, end: start + writtenLength(written, length) })
    }
    if (found.length === search.words.length) {
      marks.push(...found)
      first += search.words.length - 1
    }
  }
  return marks
}

/** Two lines with this same text are one result. */
const textOf = ({ korean }: Pick<SearchLine, 'korean'>) => same(korean).replace(/\s+/g, ' ').trim()

/** In the order of the lines. The same line again in one lesson is there once. */
export function searchLines(search: WordSearch, index: LineIndex): FoundLine[] {
  // The first word is enough to leave most lines out.
  const places = new Set<number>()
  for (const reading of search.words[0]!) {
    const words = reading.kind === 'exact' ? [reading.name] : index.wordsLike(reading.name)
    for (const word of words) {
      // Without the line, a word that Sona knows from another line can look like another one.
      if (lengthByRule(reading, word) > 0 || index.knownFormsOf(word)?.has(reading.name)) {
        index.words.get(word)?.forEach((place) => places.add(place))
      }
    }
  }

  const found = new Map<string, FoundLine>()
  for (const place of [...places].sort((left, right) => left - right)) {
    const line = index.lines[place]!
    const marks = marksIn(index.wordsOfLine(place), search, index, line)
    if (marks.length === 0) {
      continue
    }
    const key = `${line.lessonId} ${textOf(line)}`
    const before = found.get(key)
    if (before) {
      before.times += 1
    } else {
      found.set(key, { ...line, marks, times: 1 })
    }
  }
  return [...found.values()]
}

/** The Library finds so many lines with this word, without the line of the learner itself. */
export function countOthers(word: string, own: Pick<SearchLine, 'lessonId' | 'korean'>, index: LineIndex): number {
  const search = readSearch(word, index)
  // The same line again in its lesson is one line there.
  const isOwn = (line: SearchLine) => line.lessonId === own.lessonId && textOf(line) === textOf(own)
  return search ? searchLines(search, index).filter((line) => !isOwn(line)).length : 0
}

// ---------- typing ----------

/** As the keys give them: ㅘ is ㅗ and ㅏ. */
const KEYS: Record<string, string> = {
  ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ',
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
}
const keysOf = (text: string) =>
  [...text]
    .map((letter) => {
      const parts = takeApart(letter)
      return parts ? [parts.start, parts.vowel, parts.final].map((part) => KEYS[part] ?? part).join('') : (KEYS[letter] ?? letter)
    })
    .join('')

/** Without the letters of a syllable that is not there yet: 우산ㅇ is 우산. */
export const withoutOpenSyllable = (typed: string) => typed.normalize('NFC').replace(/[ㄱ-ㆎ]+\s*$/, '')

const NEXT_KEYS = list('다 요 어요 아요 면 워요 려요 니다 니까 세요')

/** If more letters can still make a word of a line, a known word, or a part of one of these names. */
export function canBecome(typed: string, index: LineIndex, names: string[]): boolean {
  const text = same(typed).trim()
  const keys = keysOf(text)
  if (!keys) {
    return true
  }
  const starts = (word: string) => keysOf(word).startsWith(keys)
  if (names.some((name) => { const of = same(name); return [...of].some((_, at) => starts(of.slice(at))) })) {
    return true
  }

  const words = wordsOf(text).map((word) => word.text)
  const last = words.at(-1)
  if (!last) {
    return false
  }
  if (words.length > 1) {
    const all = words.join(' ')
    return index.lines.some((_, place) => {
      const of = index.wordsOfLine(place).map((word) => word.text)
      return of.some((_word, at) => keysOf(of.slice(at).join(' ')).startsWith(keysOf(all)))
    })
  }

  const like = index.wordsLike(last)
  if (like.some(starts) || [...index.kinds.keys()].some(starts)) {
    return true
  }
  const isThere = (reading: Reading) => like.some((word) => lengthOf(reading, word, index) > 0)
  // 우산으 on the way to 우산으로.
  for (let length = 1; length < last.length; length += 1) {
    const noun = last.slice(0, length)
    const end = keysOf(last.slice(length))
    if ([...endsAfter(noun)].some((one) => keysOf(one).startsWith(end)) && isThere({ kind: 'noun', name: noun })) {
      return true
    }
  }
  // 춥 on the way to 춥다 or 추워요, and 먹으 to 먹으면.
  return NEXT_KEYS.some((next) => guessVerbs(last + next).some((name) => isThere({ kind: 'verb', name })))
}
