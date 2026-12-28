import { INDONESIAN_STYLE, LANGUAGE_NAMES, type MeaningLanguage } from './meaning-language.js'
import { buildWordTypeRules } from './word-type.js'

export interface WordQuestion {
  token: string
  sentenceContext: string
  canonicalForm?: string
  language: MeaningLanguage
}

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
      ? 'Return JSON with: surface, romanization, meaning, pattern, register, sentence_translation, grammarExplanation, wordKind, basicForm, basicMeaning. Keep grammarExplanation concise and specific to this sentence.'
      : 'Return JSON with: surface, romanization, meaning, pattern, register, sentence_translation, wordKind, basicForm, basicMeaning.',
    // These go on a small window and on review cards. Without this the model writes whole paragraphs.
    `Keep these short, as on a flashcard, with no explanation in them: meaning is the ${LANGUAGE_NAMES[language]} of the word in this sentence, at most 6 words. pattern is only the name of the pattern, at most 6 words. register is at most 3 words.`,
    buildWordTypeRules(language),
  ]
    .filter(Boolean)
    .join('\n')
}
