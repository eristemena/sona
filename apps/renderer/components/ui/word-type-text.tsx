import type { MeaningLanguage } from '@sona/domain/content/meaning-language'
import { toWordTypeLine, type WordType } from '@sona/domain/content/word-type'

import { langOf } from './meaning-text'

/** "kata sifat, dari 바쁘다 (sibuk)": the kind of the word, and its basic form. */
export function WordTypeText({
  language,
  meaning,
  token,
  wordType,
}: {
  language: MeaningLanguage
  /** The one above this line. It is not said again. */
  meaning: string | null
  token: string
  wordType: WordType
}) {
  const { from, kindName, meaning: basicMeaning } = toWordTypeLine(wordType, { token, meaning, language })
  return (
    <span className="fade-in" lang={langOf(language)}>
      {kindName}
      {from ? (
        <>
          , {from.word}{' '}
          <span className="whitespace-nowrap font-ko leading-none" lang="ko">
            {from.basicForm}
          </span>
        </>
      ) : null}
      {basicMeaning ? ` (${basicMeaning})` : null}
    </span>
  )
}
