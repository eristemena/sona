/** The language of the meanings, as in `lang`. Menus, buttons and messages stay English. */
export type MeaningLanguage = 'en' | 'id'

/** A page that just opens does not know the switch. The answer says which language it is. */
export type AskedLanguage = MeaningLanguage | 'chosen'

export const isMeaningLanguage = (value: unknown): value is MeaningLanguage => value === 'en' || value === 'id'

export const LANGUAGE_NAMES: Record<MeaningLanguage, string> = { en: 'English', id: 'Indonesian' }

export const otherLanguage = (language: MeaningLanguage): MeaningLanguage => (language === 'en' ? 'id' : 'en')

/** Very common small words. A word that is in both languages is in no list. */
export const COMMON_WORDS: Record<MeaningLanguage, readonly string[]> = {
  en: [
    ...['the', 'is', 'are', 'was', 'were', 'be', 'am', 'it', 'to', 'of', 'and', 'for', 'with', 'from', 'that', 'this'],
    ...['i', 'you', 'he', 'she', 'we', 'they', 'my', 'your', 'his', 'her', 'their', 'in', 'on', 'at', 'not', 'but'],
    ...['have', 'has', 'had', 'do', 'does', 'did', 'will', 'can', 'when', 'what', 'there', 'an', 'as', 'or', 'if'],
  ],
  id: [
    ...['yang', 'di', 'ke', 'dari', 'dan', 'untuk', 'dengan', 'pada', 'ini', 'itu', 'tidak', 'bukan', 'ada', 'adalah'],
    ...['aku', 'saya', 'kamu', 'anda', 'kita', 'kami', 'dia', 'mereka', 'akan', 'sudah', 'belum', 'bisa', 'mau'],
    ...['juga', 'karena', 'jadi', 'atau', 'tapi', 'sangat', 'lagi', 'sedang', 'seperti', 'kalau', 'saat', 'nggak'],
  ],
}

const hasLatinLetter = (text: string) => /[A-Za-z]/.test(text)

/**
 * True when nobody could take the text for this language: it has at least two small words of the other one and none of
 * its own, or no Latin letter at all. One word such as "payung" says nothing, and is never wrong.
 */
export function isWrongLanguage(text: string, language: MeaningLanguage): boolean {
  if (!hasLatinLetter(text)) {
    return true
  }
  const words = text.toLowerCase().match(/[a-z]+/g) ?? []
  const count = (one: MeaningLanguage) => words.filter((word) => COMMON_WORDS[one].includes(word)).length
  return count(language) === 0 && count(otherLanguage(language)) >= 2
}

/**
 * The answers for a group, with null for the ones in the wrong language. When more than half are wrong, nothing stays:
 * then the short ones are wrong too, and nobody can see it. Null is an answer that was no good before.
 */
export function keepRightLanguage<Answer>(
  answers: Array<Answer | null>,
  language: MeaningLanguage,
  textsOf: (answer: Answer) => string[],
): Array<Answer | null> {
  const right = answers.map((answer) =>
    answer !== null && textsOf(answer).some((text) => isWrongLanguage(text, language)) ? null : answer,
  )
  const wrong = answers.filter((answer, index) => answer !== null && right[index] === null).length
  return wrong > answers.length / 2 ? answers.map(() => null) : right
}

/** How the Indonesian sounds. Every task for Claude that writes Indonesian has this. */
export const INDONESIAN_STYLE = [
  'Write everyday, polite Indonesian, as people in Indonesia really say it. It must not sound like a schoolbook, an official letter or a word-for-word translation.',
  'Work straight from the Korean, and say no more than it says: add no reason, feeling or detail.',
  'The ending of each Korean sentence decides its tone, also when the sentences around it have another one.',
  'Casual, without 요 or -니다: aku for "I", kamu for "you", and spoken words such as nggak or banget are fine.',
  'Polite, with 요, also when a person tells a story: saya for "I", never aku or -ku. Use standard words such as tidak and sangat, and no spoken short forms such as nggak, banget, ngapain, gimana or ngantuk.',
  'Formal, with -니다: saya, and Anda for "you".',
  'Words in quotation marks have the tone of the person who says them. The sentence around them keeps its own tone.',
  'To an older person or a stranger, use a word such as Kak, Bu, Pak or Nenek in the place of "you", or leave it out, and always speak with respect.',
  'A group, such as 여러분, is teman-teman or kalian, and hadirin only in a formal speech. When a word says who they are, as in 승객 여러분, use that word: para penumpang. Never write kakak, bapak or ibu for a group, unless the Korean says so.',
  'Polite is not stiff: write what a polite person says aloud. Take the short, usual words, such as "mau apa" and not "ingin melakukan apa".',
  'A polite question with 뭐 해요 is never "ngapain". For now it is "sedang apa", and for a habit "biasanya melakukan apa".',
  'Never use slang such as gabut or mager, not in a casual sentence and not as a second meaning of a word.',
  'Write kita when the listener belongs to it, and kami when not.',
  'Korean often does not say who acts. Then leave it out in Indonesian too, above all when a person says how they feel. Add saya or aku only when the sentence is not clear without it.',
].join(' ')
