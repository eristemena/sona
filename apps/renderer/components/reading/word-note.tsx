import { Check, Plus, X } from 'lucide-react'
import { useEffect, type ReactNode, type Ref } from 'react'

import { showSyllables } from '@sona/domain/content/latin-syllables'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import type { useWordLookup } from '../../lib/use-word-lookup'
import type { WordSound } from '../../lib/use-word-sound'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { asksForReload, ErrorMessage } from '../ui/error-message'
import { KoreanText } from '../ui/korean-text'
import { MeaningText } from '../ui/meaning-text'
import { PenLine } from '../ui/pen-line'
import { SoundButton } from '../ui/sound-button'
import { WordTypeText } from '../ui/word-type-text'
import { MeaningNoteTitle } from './meaning-note'
import { getPenSize, GreyLines } from './note-parts'

type WordLookup = ReturnType<typeof useWordLookup>

/** The name of the button, and of the note that it opens. */
export const MEANING_OF_LINE = 'Meaning of this line'

const BUTTON = 'min-h-12 text-[15px] max-tablet:flex-1 max-[351px]:px-1 min-[1440px]:text-[16px]'

/**
 * What a word means. On a computer it stands beside the text, behind the double red line of a Korean notebook. On a
 * smaller screen it is a sheet above the audio bar. It stays open while the audio plays. The meaning of the current
 * line stands in the same place.
 */
export function WordNote({
  breakdown,
  isTall,
  language,
  lookup,
  meaning,
  onCloseMeaning,
  onListen,
  onRemoveMeaning,
  onShowOthers,
  ref,
  savedLine,
  sound,
}: {
  /** Stands under the meaning, outside of the part that is read aloud. */
  breakdown: ReactNode
  /** The sheet gets more of the screen. */
  isTall: boolean
  language: MeaningLanguage
  lookup: WordLookup
  /** Null while it is closed. */
  meaning: ReactNode
  onCloseMeaning: () => void
  onListen: () => void
  onRemoveMeaning: () => void
  /** Opens the Library with this word. */
  onShowOthers: (word: string) => void
  ref: Ref<HTMLElement>
  /** The saved place, while the learner looks at another line. */
  savedLine: number | null
  sound: WordSound
}) {
  const { dismissLookup, isLoadingLookup, result, target } = lookup

  function close() {
    if (meaning) {
      onCloseMeaning()
      return
    }
    dismissLookup()
    target?.anchorElement.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (!target && !meaning) {
      return
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        close()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })

  return (
    <aside
      aria-label={meaning ? MEANING_OF_LINE : 'Word note'}
      className={cn(
        // The place of the scroll bar is always free, or the text moves when a breakdown opens.
        'overflow-y-auto border-(--grid) [scrollbar-gutter:stable] bg-(--paper)',
        'max-desktop:absolute max-desktop:inset-x-0 max-desktop:bottom-0 max-desktop:z-20 max-desktop:border-t-[3px] max-desktop:border-double max-desktop:px-5 max-desktop:pb-5 max-desktop:pt-4 tablet:max-desktop:px-8',
        // "relative" keeps the hidden texts for a screen reader in the note, or they make the page longer.
        'desktop:relative desktop:border-l-[5px] desktop:border-double desktop:px-7 desktop:pb-8 desktop:pt-7 min-[1440px]:pl-10 min-[1440px]:pr-12 min-[1440px]:pt-[34px]',
        isTall ? 'max-desktop:max-h-[60dvh]' : 'max-desktop:max-h-[45dvh]',
        target || meaning ? 'max-desktop:slide-up' : 'max-desktop:hidden',
      )}
      ref={ref}
    >
      {meaning ? <MeaningNoteTitle onClose={close} onRemove={onRemoveMeaning} /> : null}
      {/* Always there, or a screen reader does not say what comes into it. */}
      <div aria-live="polite">{meaning}</div>
      {breakdown}

      {meaning ? null : target ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 desktop:block">
              <div className="flex items-center gap-1.5 desktop:gap-3">
                <h2 className="break-all font-ko text-[32px] font-bold leading-tight desktop:text-[44px]" lang="ko">
                  {target.token}
                </h2>
                <SoundButton label={<KoreanText>{`Listen to ${target.token}`}</KoreanText>} onClick={onListen} />
              </div>
              {result?.romanization ? (
                <p className="text-(--soft)">{showSyllables(target.token, result.romanization)}</p>
              ) : null}
              <LessonCard cardWord={lookup.studyStatus?.lessonCardWord} token={target.token} />
            </div>
            <button
              aria-label="Close word note"
              className="-mr-3 grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-(--gridlo)"
              onClick={close}
              type="button"
            >
              <X aria-hidden="true" className="size-[22px]" />
            </button>
          </div>

          {sound.failureMessage ? (
            <ErrorMessage className="mt-2">{sound.failureMessage}</ErrorMessage>
          ) : sound.isSlow ? (
            <p className="mt-2 text-(--soft)" role="status">
              Loading...
            </p>
          ) : null}

          <div aria-live="polite">
            {isLoadingLookup ? <p className="mt-3 text-(--soft)">Looking it up</p> : null}
            {result ? <WordAnswer language={language} lookup={lookup} /> : null}
          </div>
          {lookup.others ? (
            <Button className="mt-2.5 tablet:mt-3" onClick={() => onShowOthers(lookup.others!.word)} variant="more">
              In {lookup.others.count} other {lookup.others.count === 1 ? 'line' : 'lines'}
            </Button>
          ) : null}
        </>
      ) : (
        <div className="space-y-1 pt-1 text-(--soft)">
          <p>Click a word to see what it means.</p>
          <p>Press E to see what the line means.</p>
          <p>Press B to break the line down.</p>
          {savedLine === null ? null : <p className="pt-[18px]">Your place is still line {savedLine}.</p>}
        </div>
      )}
    </aside>
  )
}

/** The word of the card stands there only when the sentence has another ending. */
function LessonCard({ cardWord, token }: { cardWord: string | undefined; token: string }) {
  return cardWord ? (
    <p className="basis-full text-(--soft) desktop:mt-2">
      From your cards
      {cardWord === token ? null : (
        <>
          :{' '}
          <span className="relative inline-block font-ko text-[18px] font-bold text-(--ink)" lang="ko">
            {cardWord}
            <PenLine className="-bottom-1 left-0 h-[5px] w-full" />
          </span>
        </>
      )}
    </p>
  ) : null
}

function WordAnswer({ language, lookup }: { language: MeaningLanguage; lookup: WordLookup }) {
  const { grammarFailure, isGrammarHidden, isLoadingGrammar, isWordTypeLate, lookupFailure, result, target, wordType } = lookup
  if (!result || !target) {
    return null
  }

  if (lookupFailure) {
    return (
      <div className="mt-3 desktop:mt-5">
        <ErrorMessage help="Words you looked up before still open.">{lookupFailure}</ErrorMessage>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {asksForReload(lookupFailure) ? null : (
            <Button className={BUTTON} onClick={() => void lookup.retryLookup()}>
              Try again
            </Button>
          )}
          <DeckState lookup={lookup} />
        </div>
        <ActionFailure lookup={lookup} />
        <p className="mt-4 text-(--soft)">A card you add now has no meaning yet.</p>
      </div>
    )
  }

  const explanation = isGrammarHidden ? null : result.grammarExplanation

  return (
    <>
      {/* With the line, the space under the meaning is divided around it, so the note gets only one line higher. */}
      <p
        className={cn(
          'pen fade-in mt-2 desktop:mt-5',
          wordType === null ? 'mb-3 desktop:mb-[22px]' : 'mb-1 desktop:mb-2',
          getPenSize(result.meaning),
        )}
      >
        <MeaningText language={language}>{result.meaning}</MeaningText>
      </p>
      {/* A line that comes late finds its place free, so the buttons do not move. On a computer it
          can need two lines. On a smaller screen the note grows to the top. */}
      {wordType === null ? null : (
        <p
          className={cn('mb-2 min-h-[1lh] desktop:mb-3.5', isWordTypeLate && 'desktop:min-h-[2lh]')}
          data-word-type
        >
          {wordType ? (
            <WordTypeText language={language} meaning={result.meaning} token={target.token} wordType={wordType} />
          ) : null}
        </p>
      )}
      <p className="text-(--soft)">
        <b className="font-semibold text-(--ink) desktop:block desktop:text-[18px]">
          <MeaningText language={language}>{result.pattern}</MeaningText>
        </b>{' '}
        <MeaningText language={language}>{result.register}</MeaningText>
      </p>

      {explanation || grammarFailure || isLoadingGrammar ? (
        <div className="mt-3 border-t border-(--gridlo) pt-3 desktop:mt-[18px] desktop:pt-[18px]">
          {explanation ? (
            <p className="leading-[1.6]">
              <MeaningText language={language}>{explanation}</MeaningText>
            </p>
          ) : grammarFailure ? (
            <ErrorMessage>{grammarFailure}</ErrorMessage>
          ) : (
            <GreyLines />
          )}
        </div>
      ) : null}

      <p className="mt-3 text-[17px] desktop:mt-[18px] desktop:border-t desktop:border-(--gridlo) desktop:pt-[18px]">
        <MeaningText language={language}>{result.sentenceTranslation}</MeaningText>
      </p>

      <ActionFailure lookup={lookup} />
      <div className="mt-4 flex flex-wrap items-center gap-3 desktop:mt-7">
        <DeckState lookup={lookup} />
        {asksForReload(grammarFailure) ? null : (
          <Button
            className={BUTTON}
            onClick={() =>
              result.grammarExplanation ? lookup.toggleGrammar() : void lookup.requestGrammarExplanation()
            }
            working={isLoadingGrammar && 'Explaining...'}
          >
            {explanation ? 'Hide grammar' : grammarFailure ? 'Try again' : 'Explain grammar'}
          </Button>
        )}
      </div>
    </>
  )
}

/** What the learner can do with this word, or what is already done. */
function DeckState({ lookup }: { lookup: WordLookup }) {
  const status = lookup.studyStatus?.eligibility
  const added = lookup.addToDeckResult?.disposition

  if (status === 'known-word') {
    return (
      <p className="flex flex-wrap items-center gap-2">
        You know this word.
        <Button onClick={() => void lookup.clearKnownStatus()} variant="plain" working={lookup.isClearingKnown && 'Undoing...'}>
          Undo
        </Button>
      </p>
    )
  }

  if (status === 'already-in-deck' || status === 'deferred' || added) {
    const isLater = added ? added === 'deferred' : status === 'deferred'

    return (
      <p className="flex min-h-12 items-center gap-2 font-semibold">
        <Check aria-hidden="true" className="size-5 text-(--red)" />
        {isLater ? 'Saved. Its card comes later.' : 'In your deck'}
      </p>
    )
  }

  return (
    <Button
      className={cn('px-[18px]', BUTTON)}
      onClick={() => void lookup.addToDeck()}
      variant={lookup.lookupFailure ? 'secondary' : 'primary'}
      working={lookup.isAddingToDeck && 'Saving...'}
    >
      {lookup.lookupFailure ? null : <Plus aria-hidden="true" className="size-[18px] max-[351px]:hidden" />}
      Add to deck
    </Button>
  )
}

function ActionFailure({ lookup }: { lookup: WordLookup }) {
  return lookup.actionFailure ? (
    <ErrorMessage className="mt-3" help={asksForReload(lookup.actionFailure) ? null : 'Try again.'}>
      {lookup.actionFailure}
    </ErrorMessage>
  ) : null
}
