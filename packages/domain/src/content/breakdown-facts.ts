import type { PieceKind } from './breakdown.js'

export interface Fact {
  kind: Exclude<PieceKind, 'word'>
  /** All ways to write it. A consonant alone is an ending that melts into the syllable before it. */
  forms: readonly string[]
  /** What it does, checked with the dictionary of the National Institute of Korean Language. The words are Sona's own. */
  text: string
}

const particle = (forms: string, text: string): Fact => ({ kind: 'particle', forms: forms.split(' '), text })
const ending = (forms: string, text: string): Fact => ({ kind: 'ending', forms: forms.split(' '), text })

/**
 * What the common particles and endings do. Claude chooses the one that fits the line. The names are saved with each
 * breakdown: when a fact turns out to be wrong, Sona can find where it was used. So never give an old name a new sense.
 *
 * The list is not complete, and need not be: a form that is not here only loses its name. But a form that is here can have
 * no other name than the ones here. So a form with more senses, such as 지 or 니, stays out until each sense has a fact.
 */
export const FACTS = {
  topic: particle('은 는', 'Marks what the sentence is about, or sets it against something else.'),
  subject: particle('이 가', 'Marks who or what does it or is like that. Before 되다 and 아니다: what it becomes, or is not.'),
  'subject-respect': particle('께서', 'Marks who does it, with respect for this person.'),
  object: particle('을 를', 'Marks what the action is done to.'),
  place: particle('에', 'Where something is.'),
  time: particle('에', 'When.'),
  goal: particle('에', 'Where the way goes to.'),
  per: particle('에', 'For each, as in 하루에 세 번, three times a day.'),
  'place-of-action': particle('에서', 'The place where somebody does something. Also: from there.'),
  person: particle(
    '에게 한테 께 에게서 한테서',
    'The person or animal that gets something. Also the one that it comes from: 에게서 and 한테서 only this. 께 shows respect.',
  ),
  direction: particle('로 으로', 'The direction, or the thing or way that is used.'),
  as: particle('로 으로', '"As": the job or the role that somebody has.'),
  with: particle('와 과 하고 랑 이랑', '"With" a person, or "and" between two nouns.'),
  also: particle('도', '"Also". Also "even", and with 안, 못 or 없다 "not even".'),
  only: particle('만', '"Only".'),
  belongs: particle('의', 'Belongs to.'),
  until: particle('까지', 'Up to there or then.'),
  from: particle('부터', 'From then on, the start.'),
  than: particle('보다', '"Than", when two things are compared.'),

  polite: ending('아요 어요 여요 요', 'Polite. The same form says, asks, asks for something or proposes.'),
  casual: ending(
    '아 어 여 야 이야',
    'Casual, not polite. The same form says, asks, tells somebody to do it or proposes. After a noun, 야/이야 is "is" or "are".',
  ),
  'polite-is': ending('이에요 예요 에요', 'Polite, after a noun: "is" or "are". Also in 아니에요. Says or asks.'),
  formal: ending('ㅂ니다 습니다 니다 ㅂ니까 습니까 니까', 'Very polite and formal.'),
  past: ending('았 었 였', 'The past, or something that is finished.'),
  guess: ending('겠', 'A guess, or what the speaker wants to do.'),
  future: {
    kind: 'ending',
    forms: ['거예요', 'ㄹ 거예요', '을 거예요', '거야', 'ㄹ 거야', '을 거야'],
    text: 'With (으)ㄹ: what will be, as the speaker sees it. A plan, a guess, or what they are sure of.',
  },
  wish: { kind: 'ending', forms: ['고 싶'], text: 'What somebody wants to do.' },
  not: { kind: 'ending', forms: ['지 않'], text: '"Not": somebody does not do it, or it is not like that.' },
  respect: ending('시 으시', 'Shows respect for the person who does it.'),
  'polite-respect': ending('세요 으세요', 'Polite and with respect: says, asks or asks for something.'),
  and: ending('고', '"And", and after a verb also "and then".'),
  'then-because': ending('아서 어서 여서 서 라서 이라서', '"And then", or the reason. After a noun, (이)라서 is only the reason.'),
  if: ending('면 으면 다면 ㄴ다면 는다면 라면 이라면', '"If", "when".'),
  but: ending('지만', '"But".'),
  situation: ending('는데 은데 ㄴ데 데', 'First says the situation, before the main thing comes.'),
  because: ending('니까 으니까', 'The reason.'),
  'before-noun': ending(
    '는 은 ㄴ',
    'Describes the noun after it. With a verb: 는 for now, (으)ㄴ for the past. With an adjective: (으)ㄴ, for how it is.',
  ),
  'shall-we': ending(
    'ㄹ까요 을까요 까요 ㄹ까 을까 까 ㄹ래요 을래요 래요 ㄹ래 을래 래',
    '(으)ㄹ까요 asks for a guess or proposes. (으)ㄹ래요 asks or says what somebody wants. Without 요 it is casual.',
  ),
  'just-noticed': ending('네요 네 구나 는구나', 'The speaker just noticed it.'),
  'you-know-it': ending('지요 죠', 'The speaker thinks that the other person knows it too.'),
} satisfies Record<string, Fact>

export type FactName = keyof typeof FACTS

export const FACT_NAMES = Object.keys(FACTS) as FactName[]

/** If the list has this way to write a particle or an ending, under any name. */
export const isKnownForm = (kind: PieceKind, text: string): boolean =>
  Object.values(FACTS).some((fact) => fact.kind === kind && fact.forms.includes(text))

export const isFactName = (value: unknown): value is FactName => typeof value === 'string' && Object.hasOwn(FACTS, value)

/** The list as Claude gets it. */
export const describeFacts = (): string =>
  Object.entries(FACTS)
    .map(([name, { forms, kind, text }]) => `${name} (${kind} ${forms.join('/')}): ${text}`)
    .join('\n')
