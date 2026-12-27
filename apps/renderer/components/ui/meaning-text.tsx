import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import { KoreanText } from './korean-text'

/** The page is in English, so only another language needs a name. For a field and for a whole text. */
export const langOf = (language: MeaningLanguage) => (language === 'en' ? undefined : language)

/** A meaning, or another text about Korean, in the language of the learner. A screen reader then speaks it right. */
export function MeaningText({ children, language }: { children: string; language: MeaningLanguage }) {
  const text = <KoreanText>{children}</KoreanText>
  return language === 'en' ? text : <span lang={language}>{text}</span>
}
