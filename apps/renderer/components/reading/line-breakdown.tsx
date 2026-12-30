import { Check } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { describeBreakdownPrice } from '@sona/domain/content/breakdown'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import type { LineBreakdownView, RemakeState } from '../../lib/use-line-breakdown'
import { Button } from '../ui/button'
import { asksForReload, ErrorMessage } from '../ui/error-message'
import { KeyHint } from '../ui/key-hint'
import { BreakdownNote, BreakdownPart, BreakdownRows, VerbSteps } from './breakdown-parts'
import { GreyLines } from './note-parts'

const NOTHING = {
  nothing: {
    title: 'There is nothing to break down here.',
    help: 'Claude found nothing in it to explain.',
  },
  'too-long': { title: 'This line is too long to break down.', help: 'Make two lines of it in Edit lesson.' },
}

/**
 * Under the meaning of a line: how this line is built. It stands outside the part of the note that is read aloud, or a
 * screen reader would read the whole table at once.
 */
export function LineBreakdown({
  beside,
  isJustThere,
  isWide = false,
  korean,
  language,
  onMakeAgain,
  onRemove,
  onToggle,
  remake,
  view,
  voiceText,
}: {
  /** In the place of the text about the voice. */
  beside?: ReactNode
  /** After a wait. */
  isJustThere: boolean
  /** Its sheet is wide in every window from 641 px. The note in Reading is not. */
  isWide?: boolean
  korean: string
  language: MeaningLanguage
  onMakeAgain: () => void
  /** Just before a button goes away, while the focus can still be on it. */
  onRemove: () => void
  onToggle: () => void
  remake: RemakeState
  view: LineBreakdownView
  /** What the voice does at the end of this line, or null. The part that is read aloud has it too. */
  voiceText: string | null
}) {
  return (
    <div className="text-[16px] leading-normal">
      {view.kind === 'nothing' || view.kind === 'too-long' ? (
        <div className="mb-3.5 mt-4 desktop:mt-[22px]">
          <p className="font-semibold">{NOTHING[view.kind].title}</p>
          <p className="text-(--soft)">{NOTHING[view.kind].help}</p>
          {beside ? <div className="mt-3">{beside}</div> : null}
        </div>
      ) : (
        <div className="my-3 flex flex-wrap items-center gap-x-3.5 gap-y-2 tablet:my-3.5 desktop:my-[18px]">
          {view.kind === 'failed' && asksForReload(view.message) ? null : (
            <MainButton kind={view.kind} onClick={onToggle} onRemove={onRemove} />
          )}
          {beside ?? (
            // There is always room for two lines, so nothing moves when the text comes.
            <p aria-hidden="true" className="min-h-[41px] min-w-[175px] flex-1 content-center text-[15px] leading-[1.35] text-(--soft)">
              {voiceText}
            </p>
          )}
        </div>
      )}

      <p className="sr-only" role="status">
        {!isJustThere ? null : view.kind === 'open' ? 'The breakdown is there.' : view.kind === 'nothing' ? NOTHING.nothing.title : null}
      </p>

      {view.kind === 'writing' && view.isSlow ? (
        <BreakdownPart>
          <GreyLines />
          <p className="mt-2">Claude breaks down this line.</p>
          <p className="text-(--soft)">This takes some seconds, only the first time.</p>
        </BreakdownPart>
      ) : null}
      {view.kind === 'failed' ? (
        <BreakdownPart>
          <ErrorMessage help="The meaning, the lesson and the voice still work.">{view.message}</ErrorMessage>
        </BreakdownPart>
      ) : null}
      {view.kind === 'open' ? (
        <div className="fade-in">
          <BreakdownRows isWide={isWide} language={language} rows={view.breakdown.rows} />
          <VerbSteps verbs={view.breakdown.verbs} />
          {view.breakdown.note ? <BreakdownNote language={language}>{view.breakdown.note}</BreakdownNote> : null}
        </div>
      ) : null}
      {view.kind === 'open' || view.kind === 'nothing' ? (
        <End korean={korean} onMakeAgain={onMakeAgain} onRemove={onRemove} remake={remake} />
      ) : null}
    </div>
  )
}

const LABELS = { closed: 'Break it down', open: 'Hide', failed: 'Try again', writing: 'Writing...' }

/** Calls back when the element goes away with the focus in it. */
function useLeavingFocus<Kind extends HTMLElement>(onRemove: () => void) {
  const ref = useRef<Kind>(null)
  useLayoutEffect(() => {
    const element = ref.current
    return () => {
      if (element?.contains(document.activeElement)) {
        onRemove()
      }
    }
  }, [onRemove])
  return ref
}

/** All its texts have the same width, so it stays under the finger. */
function MainButton({
  kind,
  onClick,
  onRemove,
}: {
  kind: keyof typeof LABELS
  onClick: () => void
  onRemove: () => void
}) {
  const ref = useLeavingFocus<HTMLButtonElement>(onRemove)

  return (
    <Button
      aria-expanded={kind === 'open'}
      className="h-12 w-[142px] gap-[9px] whitespace-nowrap px-0 text-[16px] desktop:w-[172px]"
      onClick={onClick}
      ref={ref}
      working={kind === 'writing' && LABELS.writing}
    >
      {LABELS[kind]}
      <KeyHint>B</KeyHint>
    </Button>
  )
}

/** Says that it can be wrong, and has the way out next to it. */
function End({
  korean,
  onMakeAgain,
  onRemove,
  remake: { failure, isMade, isWriting },
}: {
  korean: string
  onMakeAgain: () => void
  onRemove: () => void
  remake: RemakeState
}) {
  const ref = useLeavingFocus<HTMLDivElement>(onRemove)
  const isAtRest = !isWriting && !isMade

  return (
    <BreakdownPart className="pb-0" ref={ref}>
      <p className="text-(--soft)">Claude wrote this. It can be wrong.</p>
      {failure ? (
        <ErrorMessage className="mt-1.5" help={asksForReload(failure) ? null : 'This one stays.'}>
          {failure}
        </ErrorMessage>
      ) : null}
      {asksForReload(failure) ? null : (
        <p className="flex min-h-11 items-center gap-3">
          {/* The same button in all its states, so the focus stays on it. */}
          <button
            aria-disabled={!isAtRest || undefined}
            className={
              isAtRest
                ? 'min-h-11 font-semibold text-(--soft) underline underline-offset-4 hover:text-(--ink)'
                : 'flex min-h-11 cursor-default items-center gap-2 font-semibold'
            }
            onClick={isAtRest ? onMakeAgain : undefined}
            type="button"
          >
            {isWriting ? (
              'Writing...'
            ) : isMade ? (
              <>
                <Check aria-hidden="true" className="size-[18px] text-(--red)" />
                Made again
              </>
            ) : (
              'Make it again'
            )}
          </button>
          {isAtRest ? <span className="text-(--soft)">{describeBreakdownPrice(korean)}</span> : null}
        </p>
      )}
    </BreakdownPart>
  )
}
