import { Check, Plus, X } from 'lucide-react'
import { useEffect, type ReactNode, type Ref } from 'react'

import type { useWordLookup } from '../../lib/use-word-lookup'
import type { WordSound } from '../../lib/use-word-sound'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { asksForReload, ErrorMessage } from '../ui/error-message'
import { KoreanText } from '../ui/korean-text'
import { PenLine } from '../ui/pen-line'
import { SoundButton } from '../ui/sound-button'
import { EnglishNoteTitle } from './english-note'
import { getPenSize, GreyLines } from './note-parts'

type WordLookup = ReturnType<typeof useWordLookup>

/** The name of the button, and of the note that it opens. */
export const ENGLISH_OF_LINE = 'English of this line'

const BUTTON = 'min-h-12 text-[15px] max-tablet:flex-1 min-[1440px]:text-[16px]'

/**
 * What a word means. On a computer it stands beside the text, behind the double red line of a Korean notebook. On a
 * smaller screen it is a sheet above the audio bar. It stays open while the audio plays. The English of the current
 * line stands in the same place.
 */
export function WordNote({
  english,
  lookup,
  onCloseEnglish,
  onListen,
  onRemoveEnglish,
  ref,
  sound,
}: {
  /** Null while it is closed. */
  english: ReactNode
  lookup: WordLookup
  onCloseEnglish: () => void
  onListen: () => void
  onRemoveEnglish: () => void
  ref: Ref<HTMLElement>
  sound: WordSound
}) {
  const { dismissLookup, isLoadingLookup, result, target } = lookup

  function close() {
    if (english) {
      onCloseEnglish()
      return
    }
    dismissLookup()
    target?.anchorElement.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (!target && !english) {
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
      aria-label={english ? ENGLISH_OF_LINE : 'Word note'}
      className={cn(
        'overflow-y-auto border-(--grid) bg-(--paper)',
        'max-desktop:absolute max-desktop:inset-x-0 max-desktop:bottom-0 max-desktop:z-20 max-desktop:max-h-[45dvh] max-desktop:border-t-[3px] max-desktop:border-double max-desktop:px-5 max-desktop:pb-5 max-desktop:pt-4 tablet:max-desktop:px-8',
        'desktop:border-l-[5px] desktop:border-double desktop:px-7 desktop:pb-8 desktop:pt-7 min-[1440px]:pl-10 min-[1440px]:pr-12 min-[1440px]:pt-[34px]',
        target || english ? 'max-desktop:slide-up' : 'max-desktop:hidden',
      )}
      ref={ref}
    >
      {english ? <EnglishNoteTitle onClose={close} onRemove={onRemoveEnglish} /> : null}
      {/* Always there, or a screen reader does not say what comes into it. */}
      <div aria-live="polite">{english}</div>

      {english ? null : target ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 desktop:block">
              <div className="flex items-center gap-1.5 desktop:gap-3">
                <h2 className="break-all font-ko text-[32px] font-bold leading-tight desktop:text-[44px]" lang="ko">
                  {target.token}
                </h2>
                <SoundButton label={<KoreanText>{`Listen to ${target.token}`}</KoreanText>} onClick={onListen} />
              </div>
              {result?.romanization ? <p className="text-(--soft)">{result.romanization}</p> : null}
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
            {result ? <WordAnswer lookup={lookup} /> : null}
          </div>
        </>
      ) : (
        <div className="space-y-1 pt-1 text-(--soft)">
          <p>Click a word to see what it means.</p>
          <p>Press E to see the line in English.</p>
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

function WordAnswer({ lookup }: { lookup: WordLookup }) {
  const { grammarFailure, isGrammarHidden, isLoadingGrammar, lookupFailure, result } = lookup
  if (!result) {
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
      <p className={cn('pen fade-in mb-3 mt-2 desktop:mb-[22px] desktop:mt-5', getPenSize(result.meaning))}>
        {result.meaning}
      </p>
      <p className="text-(--soft)">
        <b className="font-semibold text-(--ink) desktop:block desktop:text-[18px]">
          <KoreanText>{result.pattern}</KoreanText>
        </b>{' '}
        {result.register}
      </p>

      {explanation || grammarFailure || isLoadingGrammar ? (
        <div className="mt-3 border-t border-(--gridlo) pt-3 desktop:mt-[18px] desktop:pt-[18px]">
          {explanation ? (
            <p className="leading-[1.6]">
              <KoreanText>{explanation}</KoreanText>
            </p>
          ) : grammarFailure ? (
            <ErrorMessage>{grammarFailure}</ErrorMessage>
          ) : (
            <GreyLines />
          )}
        </div>
      ) : null}

      <p className="mt-3 text-[17px] desktop:mt-[18px] desktop:border-t desktop:border-(--gridlo) desktop:pt-[18px]">
        {result.sentenceTranslation}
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
      className={cn(BUTTON, 'px-[18px]')}
      onClick={() => void lookup.addToDeck()}
      variant={lookup.lookupFailure ? 'secondary' : 'primary'}
      working={lookup.isAddingToDeck && 'Saving...'}
    >
      {lookup.lookupFailure ? null : <Plus aria-hidden="true" className="size-[18px]" />}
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
