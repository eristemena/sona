import { wordsOfLine } from './breakdown.js'
import {
  MOST_PIECES,
  piecesOf,
  WITHOUT_KINDS,
  type Exercise,
  type ExerciseLine,
  type ExerciseParticle,
  type ExercisePiece,
  type ExerciseWord,
  type LineParticle,
  type VerbForm,
  type WithoutParticle,
} from './exercise.js'
import {
  canTellApart,
  FORM_KINDS,
  isBuiltAs,
  OTHER_KINDS,
  politenessOf,
  type FormKind,
  type OtherKind,
} from './exercise-forms.js'
import { findMissing, findOnlyMissing } from './exercise-missing.js'
import { hasKorean } from './korean-text.js'
import { isWrongLanguage, type MeaningLanguage } from './meaning-language.js'
import { bare, fitsSound } from './particles.js'

const LONGEST_TEXT = 40
const MOST_ALSO_RIGHT = 6
export const LONGEST_NEW_MEANING = 90

/** `fits: false` is what Claude said. A failed check is what Sona found. */
export type ExerciseResult = { exercise: Exercise } | { fits: false } | { failedCheck: number }

/**
 * Looks at the answer of Claude for one line. One mistake, and the line is not used. The numbers are the ones of the
 * spec. 0 is an answer in another form.
 */
export function checkExercise(line: ExerciseLine, answer: unknown): ExerciseResult {
  try {
    const written = readAnswer(answer)
    return written ? { exercise: check(line, written) } : { fits: false }
  } catch (error) {
    if (error instanceof FailedCheck) {
      return { failedCheck: error.number }
    }
    throw error
  }
}

class FailedCheck extends Error {
  constructor(readonly number: number) {
    super(`Check ${number} failed.`)
  }
}

function must(condition: boolean, number: number): asserts condition {
  if (!condition) {
    throw new FailedCheck(number)
  }
}

function check(line: ExerciseLine, written: WrittenAnswer): Exercise {
  const { extra, others, verb } = written
  const words = checkPieces(line, written.words, verb.form)
  checkForms(line, written)
  checkExtra(words, extra.text, verb)
  const agreed = keepAgreed(words, checkAlsoRight(words, written))
  checkTexts(
    [verb, ...others].map(({ means }) => means).concat([...words.flatMap(({ particles }) => particles), extra].map(({ does }) => does)),
    line.language,
  )
  return {
    words: agreed.words,
    basicForm: verb.basicForm,
    right: { form: verb.form, kind: verb.kind, means: verb.means },
    others,
    extra,
    alsoRight: agreed.alsoRight.slice(0, MOST_ALSO_RIGHT),
  }
}

/** Checks 1 to 3: the pieces and the verb are the line, the particles fit, and there is a key for each piece. */
function checkPieces(line: ExerciseLine, written: WrittenAnswer['words'], form: string): ExerciseWord[] {
  const { korean } = line
  const inLine = wordsOfLine(korean)
  const ofForm = wordsOfLine(form)
  must(ofForm.length > 0 && inLine.slice(written.length).join(' ') === ofForm.join(' '), 1)
  const words = written.map(({ particles, word }, index): ExerciseWord => {
    const text = inLine[index]!
    const end = particles.map((one) => one.text).join('')
    // Claude writes 역에서 or only 역 beside 에서. The line says which one it is.
    must(text.endsWith(end) && (word === text || word + end === text), 1)
    return {
      text: text.slice(0, text.length - end.length),
      particles: particles.map(({ does, newMeaning, text, without }) => ({
        text,
        does,
        without: without === undefined ? null : readWithout(line, without, newMeaning),
      })),
    }
  })
  must(words.every(({ particles, text }) => [text, ...particles.map((one) => one.text)].every((one) => bare(one) !== '')), 1)

  words.forEach(({ particles, text }) =>
    particles.reduce((before, { text: particle }) => {
      must(fitsSound(bare(before), { kind: 'particle', text: particle }), 2)
      return before + particle
    }, text),
  )

  const count = piecesOf(words).length
  must(count >= 1 && count <= MOST_PIECES, 3)
  return words
}

/** No check that leaves the line out: a mistake here only means that Sona does not know what this one particle does. */
function readWithout({ language, meaning }: ExerciseLine, kind: unknown, written: unknown): WithoutParticle {
  if (kind !== 'changes') {
    const known = WITHOUT_KINDS.find((one) => one === kind)
    return { kind: known === 'same' || known === 'needed' ? known : 'unclear' }
  }
  const newMeaning = typeof written === 'string' ? cleanText(written) : ''
  const isGood =
    newMeaning !== '' &&
    newMeaning.length <= LONGEST_NEW_MEANING &&
    !hasKorean(newMeaning) &&
    !isWrongLanguage(newMeaning, language) &&
    bare(newMeaning).toLowerCase() !== bare(meaning).toLowerCase()
  return isGood ? { kind, newMeaning } : { kind: 'unclear' }
}

/** Checks 4 and 5: three real forms of the same verb, and the meaning says which one is asked. */
function checkForms({ korean, language, meaning }: ExerciseLine, { others, verb }: WrittenAnswer) {
  const forms = [verb, ...others]
  must(others.length === 2 && new Set(forms.map(({ form }) => bare(form))).size === 3, 4)
  must(new Set(forms.map(({ form }) => politenessOf(form))).size === 1, 4)
  must(forms.every(({ form, kind }) => isBuiltAs(kind, verb.basicForm, form)), 4)

  must(
    others.every(({ kind }) =>
      canTellApart({ meaning, language, korean, right: verb, other: kind, basicForm: verb.basicForm, isAdjective: verb.isAdjective }),
    ),
    5,
  )
}

/** Each particle that can be the extra one, with the ones of the line that it could stand for. */
const TOO_NEAR: Record<string, readonly string[]> = Object.fromEntries(
  [
    { extras: ['이', '가'], near: ['은', '는', '이', '가', '께서', '만'] },
    { extras: ['을', '를'], near: ['은', '는', '을', '를', '만'] },
    { extras: ['에'], near: ['에', '로', '으로'] },
    { extras: ['에서'], near: ['에서'] },
    { extras: ['에게', '한테'], near: ['에게', '한테', '께', '에게서', '한테서'] },
    { extras: ['로', '으로'], near: ['로', '으로', '에'] },
    { extras: ['와', '과', '하고'], near: ['와', '과', '하고', '랑', '이랑'] },
  ].flatMap(({ extras, near }) => extras.map((extra) => [extra, near])),
)
export const EXTRA_PARTICLES = Object.keys(TOO_NEAR)

/** Verbs that take one of these particles or the other for the same thing: 서울에 and 서울에서 살아요, 버스를 and 버스에 타요. */
const SAME_WITH_VERB: Array<{ verb: RegExp; particles: readonly string[] }> = [
  { verb: /^(살|머무르|머물|내리|나오)다$/, particles: ['에', '에서'] },
  { verb: /(가|오|다니)다$/, particles: ['에', '로', '으로', '을', '를'] },
  { verb: /^(떠나|나가|나오)다$/, particles: ['에서', '을', '를'] },
  { verb: /타다$/, particles: ['에', '을', '를'] },
  { verb: /^만나다$/, particles: ['을', '를', '와', '과', '하고', '랑', '이랑'] },
]

/** Check 6: the extra particle does not fit in the line, and its sound does not give it away. */
function checkExtra(words: ExerciseWord[], extra: string, { basicForm, form, isAdjective }: WrittenAnswer['verb']) {
  const near = Object.hasOwn(TOO_NEAR, extra) ? TOO_NEAR[extra]! : null
  must(near !== null, 6)
  const inLine = words.flatMap(({ particles }) => particles.map(({ text }) => text))
  // An adjective has no object, so 이 가방을 비싸요 is never right. 좋아하다 has one, and is no adjective.
  const isNever = (extra === '을' || extra === '를') && isAdjective && !/[아어]하다$/.test(basicForm)
  must(!inLine.some((text) => near.includes(text) && !(isNever && ['은', '는'].includes(text))), 6)
  // 커피를 마시고 싶어요 and 커피가 마시고 싶어요 are both right.
  must(!(/고\s*싶/.test(form) && ['이', '가'].includes(extra) && inLine.some((text) => text === '을' || text === '를')), 6)
  const isSame = SAME_WITH_VERB.some(
    ({ particles, verb }) =>
      verb.test(basicForm) && particles.includes(extra) && inLine.some((text) => particles.includes(text)),
  )
  must(!isSame, 6)
  must(words.some(({ text }) => fitsSound(bare(text), { kind: 'particle', text: extra })), 6)
}

/**
 * Check 7. A line with the extra particle or with another form of the page says that the exercise has two answers. A
 * line with other pieces is only taken out: nobody can build it.
 */
function checkAlsoRight(words: ExerciseWord[], { alsoRight, extra, others, verb }: WrittenAnswer): ExercisePiece[][] {
  const pieces = piecesOf(words)
  const known = new Set([namesOf(pieces)])
  const found: ExercisePiece[][] = []

  for (const line of alsoRight) {
    const texts = wordsOfLine(line).map(bare)
    must(!others.some(({ form }) => endsWithForm(texts, form)), 7)
    must(!texts.some((text) => words.some((word) => text === bare(word.text) + extra.text)), 7)
    const built = endsWithForm(texts, verb.form) ? build(texts.slice(0, -wordsOfLine(verb.form).length), pieces) : null
    if (built && built.length > 0 && !known.has(namesOf(built))) {
      known.add(namesOf(built))
      found.push(built)
    }
  }
  return found
}

/**
 * Claude says two times what happens without a particle: with its kind, and with the lines that are right too. When the
 * two do not agree, Sona believes neither.
 */
function keepAgreed(words: ExerciseWord[], alsoRight: ExercisePiece[][]) {
  const isNeeded = (one: LineParticle | null) => one?.without?.kind === 'changes' || one?.without?.kind === 'needed'
  const unclear = alsoRight.map((line) => findOnlyMissing(words, line)).filter(isNeeded)
  return {
    words: words.map(({ particles, text }) => ({
      text,
      particles: particles.map((one) => (unclear.includes(one) ? { ...one, without: { kind: 'unclear' as const } } : one)),
    })),
    alsoRight: alsoRight.filter((line) => !findMissing(words, line).missing.some(isNeeded)),
  }
}

const namesOf = (pieces: ExercisePiece[]) => pieces.map(({ kind, text }) => `${kind} ${text}`).join('|')

const endsWithForm = (texts: string[], form: string) => {
  const ofForm = wordsOfLine(form).map(bare)
  return texts.slice(-ofForm.length).join(' ') === ofForm.join(' ')
}

/** The written words as pieces of the page, each piece used once. Null when they cannot be built. */
function build(texts: string[], left: ExercisePiece[], rest = ''): ExercisePiece[] | null {
  if (rest === '' && texts.length === 0) {
    return []
  }
  const [text, isStart] = rest === '' ? [texts[0]!, true] : [rest, false]
  const after = isStart ? texts.slice(1) : texts
  for (const [index, piece] of left.entries()) {
    if ((piece.kind === 'word') === isStart && text.startsWith(bare(piece.text))) {
      const others = left.filter((_, place) => place !== index)
      const built = build(after, others, text.slice(bare(piece.text).length))
      if (built) {
        return [piece, ...built]
      }
    }
  }
  return null
}

/** Check 8. */
function checkTexts(texts: string[], language: MeaningLanguage) {
  must(texts.every((text) => text !== '' && text.length <= LONGEST_TEXT), 8)
  must([...texts, texts.join(' ')].every((text) => !isWrongLanguage(text, language)), 8)
}

/** The answer for each line, as it came. Null when it is missing or double, or when it moved to another line. */
export function findExerciseAnswers(korean: string[], answer: Record<string, unknown>): Array<Record<string, unknown> | null> {
  const written = Array.isArray(answer.lines)
    ? answer.lines.filter((one): one is Record<string, unknown> => typeof one === 'object' && one !== null)
    : []
  return korean.map((line, index) => {
    const answers = written.filter(({ number }) => number === index + 1)
    const words = wordsOfLine(line)
    const first = wordsOfLine(String(answers[0]?.firstWord ?? ''))[0]
    const isThisLine = first !== undefined && (first === words[0] || first === words.find(hasKorean))
    return answers.length === 1 && isThisLine ? answers[0]! : null
  })
}

/** `without` is undefined in an answer from before 034. */
interface WrittenParticle extends ExerciseParticle {
  without: unknown
  newMeaning: unknown
}

/** An answer in the right form. Nothing in it is checked. */
interface WrittenAnswer {
  words: Array<{ word: string; particles: WrittenParticle[] }>
  verb: VerbForm & { basicForm: string; isAdjective: boolean }
  others: VerbForm<OtherKind>[]
  extra: ExerciseParticle
  alsoRight: string[]
}

/** Null when Claude says that the line does not fit. */
function readAnswer(answer: unknown): WrittenAnswer | null {
  const fields = readObject(answer)
  if (!readYesNo(fields.fits)) {
    return null
  }
  const verb = readObject(fields.verb)
  return {
    words: readList(fields.words).map((one) => {
      const { particles, word } = readObject(one)
      return { word: readText(word), particles: readList(particles).map(readLineParticle) }
    }),
    verb: {
      ...readForm<FormKind>(verb, FORM_KINDS),
      basicForm: readText(verb.basicForm),
      isAdjective: readYesNo(verb.isAdjective),
    },
    others: readList(fields.others).map((one) => readForm<OtherKind>(one, OTHER_KINDS)),
    extra: readParticle(fields.extra),
    alsoRight: readList(fields.alsoRight).map(readText),
  }
}

function readParticle(value: unknown): ExerciseParticle {
  const { does, text } = readObject(value)
  return { text: readText(text), does: readText(does) }
}

function readLineParticle(value: unknown): WrittenParticle {
  const { newMeaning, without } = readObject(value)
  return { ...readParticle(value), without, newMeaning }
}

function readForm<Kind extends FormKind>(value: unknown, kinds: readonly Kind[]): VerbForm<Kind> {
  const { form, kind, means } = readObject(value)
  must(kinds.includes(kind as Kind), 0)
  // The sign at the end of the line is no part of the form.
  return { form: wordsOfLine(readText(form)).join(' '), kind: kind as Kind, means: readText(means) }
}

function readObject(value: unknown): Record<string, unknown> {
  must(typeof value === 'object' && value !== null && !Array.isArray(value), 0)
  return value as Record<string, unknown>
}

function readList(value: unknown): unknown[] {
  must(Array.isArray(value), 0)
  return value
}

function readText(value: unknown): string {
  must(typeof value === 'string', 0)
  return cleanText(value)
}

const cleanText = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim()

function readYesNo(value: unknown): boolean {
  must(typeof value === 'boolean', 0)
  return value
}
