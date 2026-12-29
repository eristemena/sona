import { INDONESIAN_STYLE, LANGUAGE_NAMES, type MeaningLanguage } from './meaning-language.js'
import { buildWordTypeRules } from './word-type.js'

export interface WordQuestion {
  token: string
  sentenceContext: string
  canonicalForm?: string
  language: MeaningLanguage
}

/** For the one bracket that a meaning may have. */
const POLITE_EXAMPLES: Record<MeaningLanguage, string> = { en: 'you (polite)', id: 'kamu (sopan)' }

/** The English text is letter for letter the one from before Indonesian. */
export function buildWordSystemPrompt(language: MeaningLanguage): string {
  const task =
    'Given the Korean sentence and the tapped word, return compact JSON only. Explain the tapped word or construction in this sentence, not as a dictionary gloss.'
  return language === 'en'
    ? `${task} Keep English natural and learner-safe.`
    : [
        task,
        'The learner is Indonesian. Write meaning, pattern, register, sentence_translation and grammarExplanation in Indonesian. Korean forms in them stay in Korean letters, without romanization. Name a pattern so that a beginner understands it.',
        INDONESIAN_STYLE,
      ].join(' ')
}

export function buildWordUserPrompt(
  { canonicalForm, language, sentenceContext, token }: WordQuestion,
  withGrammar: boolean,
): string {
  return [
    `Sentence context: ${sentenceContext}`,
    `Tapped token: ${token}`,
    canonicalForm ? `Known canonical form for internal caching only: ${canonicalForm}` : null,
    withGrammar
      ? 'Return JSON with: surface, romanization, meaning, pattern, register, sentence_translation, grammarExplanation, wordKind, basicForm, basicMeaning. Keep grammarExplanation concise and specific to this sentence. When the word belongs to a fixed phrase in this sentence, grammarExplanation also says what the whole phrase means.'
      : 'Return JSON with: surface, romanization, meaning, pattern, register, sentence_translation, wordKind, basicForm, basicMeaning.',
    // These go on a small window and on review cards. Without this the model writes whole paragraphs.
    `Keep these short, as on a flashcard, with no explanation in them: meaning is the ${LANGUAGE_NAMES[language]} of the tapped word as it is used in this sentence, at most 6 words, without Korean letters. It gives only the meaning, and does not name or explain a phrase. A bracket has at most 2 words, and only says how polite the word is or who is meant, such as "${POLITE_EXAMPLES[language]}". pattern is only the name of the pattern, at most 6 words. register is at most 3 words.`,
    buildWordTypeRules(language),
  ]
    .filter(Boolean)
    .join('\n')
}
