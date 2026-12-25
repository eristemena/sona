'use client'

import { Check, X } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'

import type { useWordLookup } from '../../lib/use-word-lookup'
import { Button } from '../ui/button'
import { ErrorMessage } from '../ui/error-message'

type WordLookup = ReturnType<typeof useWordLookup>

interface WordLookupPopupProps {
  lookup: WordLookup
  target: NonNullable<WordLookup['target']>
}

const WIDTH = 380
const EDGE = 12
// The heights that the header and the audio bar can have.
const HEADER = 84
const AUDIO_BAR = 88

export function WordLookupPopup({ lookup, target }: WordLookupPopupProps) {
  const popupRef = useRef<HTMLDivElement | null>(null)
  const { anchorElement } = target
  const { dismissLookup, isLoadingLookup, result } = lookup

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      const pressed = event.target as Node | null
      if (pressed && !popupRef.current?.contains(pressed) && !anchorElement.contains(pressed)) {
        dismissLookup()
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        dismissLookup()
        anchorElement.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [anchorElement, dismissLookup])

  return createPortal(
    <div
      aria-labelledby="word-lookup-title"
      className="sheet fade-in fixed z-40 overflow-y-auto border border-(--line) p-5"
      ref={popupRef}
      role="dialog"
      style={placeNextTo(anchorElement)}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="font-ko text-[32px] font-bold leading-tight" id="word-lookup-title" lang="ko">
            {target.token}
          </h2>
          {result?.romanization ? <p className="text-(--soft)">{result.romanization}</p> : null}
        </div>
        <button
          aria-label="Close word lookup"
          className="-mr-3 -mt-2 grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-(--gridlo)"
          onClick={dismissLookup}
          type="button"
        >
          <X aria-hidden="true" className="size-[22px]" />
        </button>
      </div>

      <div aria-live="polite">
        {isLoadingLookup ? <p className="mt-3 text-(--soft)">Looking it up</p> : null}
        {result ? <WordAnswer lookup={lookup} /> : null}
      </div>
    </div>,
    document.body,
  )
}

function WordAnswer({ lookup }: { lookup: WordLookup }) {
  const { grammarFailure, isLoadingGrammar, lookupFailure, result } = lookup
  if (!result) {
    return null
  }

  if (lookupFailure) {
    return (
      <div className="mt-3">
        <ErrorMessage help="Words you looked up before still open.">{lookupFailure}</ErrorMessage>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button onClick={() => void lookup.retryLookup()}>Try again</Button>
          <DeckState lookup={lookup} />
        </div>
        <ActionFailure lookup={lookup} />
        <p className="mt-3 text-(--soft)">A card you add now has no meaning yet.</p>
      </div>
    )
  }

  return (
    <>
      <p className={`pen fade-in mt-3 ${getMeaningSize(result.meaning)}`}>{result.meaning}</p>
      <p className="mt-3 text-(--soft)">
        <b className="font-semibold text-(--ink)">{result.pattern}</b> {result.register}
      </p>
      <p className="mt-3">{result.sentenceTranslation}</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <DeckState lookup={lookup} />
        {result.grammarExplanation || grammarFailure ? null : (
          <Button
            onClick={() => void lookup.requestGrammarExplanation()}
            working={isLoadingGrammar && 'Explaining...'}
          >
            Explain grammar
          </Button>
        )}
      </div>
      <ActionFailure lookup={lookup} />

      {result.grammarExplanation ? (
        <p className="mt-5 border-t border-(--gridlo) pt-4">{result.grammarExplanation}</p>
      ) : grammarFailure ? (
        <div className="mt-5 border-t border-(--gridlo) pt-4">
          <ErrorMessage>{grammarFailure}</ErrorMessage>
          <Button className="mt-3" onClick={() => void lookup.requestGrammarExplanation()}>
            Try again
          </Button>
        </div>
      ) : null}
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
      <p className="flex min-h-11 items-center gap-2 font-semibold">
        <Check aria-hidden="true" className="size-5 text-(--red)" />
        {isLater ? 'Saved. Its card comes later.' : 'In your deck'}
      </p>
    )
  }

  return (
    <Button onClick={() => void lookup.addToDeck()} working={lookup.isAddingToDeck && 'Saving...'}>
      Add to deck
    </Button>
  )
}

function ActionFailure({ lookup }: { lookup: WordLookup }) {
  return lookup.actionFailure ? (
    <ErrorMessage className="mt-3" help="Try again.">
      {lookup.actionFailure}
    </ErrorMessage>
  ) : null
}

function getMeaningSize(meaning: string): string {
  return meaning.length <= 20 ? 'text-[40px]' : meaning.length <= 45 ? 'text-[32px]' : 'text-[25px]'
}

/** Below the word, or above it when there is more room. It never covers the header or the audio bar. */
function placeNextTo(anchorElement: HTMLElement): CSSProperties {
  const word = anchorElement.getBoundingClientRect()
  const width = Math.min(WIDTH, window.innerWidth - 2 * EDGE)
  const roomBelow = window.innerHeight - AUDIO_BAR - word.bottom - 2 * EDGE
  const roomAbove = word.top - HEADER - 2 * EDGE

  return {
    width,
    left: Math.max(EDGE, Math.min(word.left, window.innerWidth - width - EDGE)),
    ...(roomBelow >= Math.min(420, roomAbove)
      ? { top: word.bottom + EDGE, maxHeight: roomBelow }
      : { bottom: window.innerHeight - word.top + EDGE, maxHeight: roomAbove }),
  }
}
