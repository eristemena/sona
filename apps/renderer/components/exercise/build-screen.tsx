'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { LINES_IN_ROUND } from '@sona/domain/content/build-line'
import type { ExerciseRound as Round } from '@sona/domain/content/exercise'

import { usePageTitle } from '../../lib/use-page-title'
import { useWait } from '../../lib/use-wait'
import { cn } from '../../lib/utils'
import { errorStatus, explainError, NOT_READY_MESSAGE } from '../../lib/web-api'
import { NoLines, RoundEnd } from '../listen/listen-end'
import { GreyLines } from '../reading/note-parts'
import { ReviewHeader } from '../review/review-header'
import { Button } from '../ui/button'
import { KeyHint } from '../ui/key-hint'
import { EmptySquares, paperWidth } from '../ui/paper-parts'
import { PAPER_ROWS } from './exercise-paper'
import { ExerciseRound } from './exercise-round'
import { ExerciseMessage, ExerciseSheet, LARGE_BUTTON } from './exercise-sheet'

const NAME = 'Build from meaning'
/** Claude, or the limit of Sona. */
const NEEDS_CLAUDE = [424, 429]

interface Failure {
  message: string
  help: string | null
}

type State =
  /** Claude can need some seconds. */
  | { kind: 'loading' }
  | { kind: 'failed'; failure: Failure }
  | { kind: 'round'; round: Round }
  | { kind: 'end'; round: Round; isStarting: boolean; failure: string | null }

interface BuildScreenProps {
  onRead: (contentItemId: string) => void
  /** A round uses the full page. It has its own way back. */
  onRoundOpenChange: (isOpen: boolean) => void
  /** Back to Today. */
  onStop: () => void
}

/** See what a line means, then build it. The server keeps the round until its end. */
export function BuildScreen({ onRead, onRoundOpenChange, onStop }: BuildScreenProps) {
  usePageTitle(NAME)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [state, setState] = useState<State>({ kind: 'loading' })
  /** The round before, also after a failure. */
  const before = useRef<Round | null>(null)
  const isOpen = useRef(true)

  const load = useCallback(async () => {
    const last = before.current
    // Ready lines come in a moment, so the end stays for them.
    const end = last?.more ? { kind: 'end' as const, round: last } : null
    setState(end ? { ...end, isStarting: true, failure: null } : { kind: 'loading' })
    try {
      if (!window.sona?.build) {
        throw new Error(NOT_READY_MESSAGE)
      }
      const round = await window.sona.build.getRound({ without: last?.lines.map(({ id }) => id) ?? [], language: 'chosen' })
      if (!isOpen.current) {
        return
      }
      if (last && round.lines.length === 0 && !round.isNothingGood) {
        // The lines were deleted in the meantime.
        setState({ kind: 'end', round: { ...last, more: 0 }, isStarting: false, failure: null })
      } else {
        setState({ kind: 'round', round })
      }
    } catch (error) {
      if (!isOpen.current) {
        return
      }
      const message = explainError(error, 'The lines could not be loaded.')
      const help = NEEDS_CLAUDE.includes(errorStatus(error) ?? 0) ? 'These lines need Claude once. Listen and build still works.' : null
      setState(end ? { ...end, isStarting: false, failure: message } : { kind: 'failed', failure: { message, help } })
    }
  }, [])

  useEffect(() => {
    isOpen.current = true
    void load()
    return () => {
      isOpen.current = false
    }
  }, [load])

  const isRoundOpen = state.kind === 'loading' || state.kind === 'failed' || (state.kind === 'round' && state.round.lines.length > 0)
  // Before the page is painted, so the menu does not show for a moment.
  useLayoutEffect(() => {
    onRoundOpenChange(isRoundOpen)
    return () => onRoundOpenChange(true)
  }, [isRoundOpen, onRoundOpenChange])

  return (
    <>
      {state.kind === 'loading' || state.kind === 'failed' ? (
        <WaitForLines failure={state.kind === 'failed' ? state.failure : null} onRetry={() => void load()} onStop={onStop} />
      ) : state.kind === 'end' ? (
        <RoundEnd
          failure={state.failure}
          isStarting={state.isStarting}
          lines={state.round.lines.length}
          more={state.round.more}
          name={NAME}
          offer="Stop here, or build some more."
          onMore={() => void load()}
          onStop={onStop}
        />
      ) : state.round.isNothingGood ? (
        <NoLines
          button="Try again"
          help="Try again takes other lines."
          name={NAME}
          onPress={() => void load()}
          title="None of these lines fits."
        />
      ) : state.round.lines.length === 0 ? (
        <NoLines
          button="Back to Today"
          help="Play a lesson and open its meanings first. Its lines come here."
          name={NAME}
          onPress={onStop}
          title="No lines to build yet."
        />
      ) : (
        <ExerciseRound
          audioRef={audioRef}
          key={state.round.id}
          onDone={() => {
            before.current = state.round
            setState({ kind: 'end', round: state.round, isStarting: false, failure: null })
          }}
          onMore={(more) => {
            // The answer can come after the last line.
            const isThis = (round: Round | null) => round?.id === state.round.id
            if (isThis(before.current)) {
              before.current = { ...before.current!, more }
            }
            setState((now) => ('round' in now && isThis(now.round) ? { ...now, round: { ...now.round, more } } : now))
          }}
          onRead={onRead}
          onStop={onStop}
          round={state.round}
        />
      )}
      {/* It stays for the next round, because a phone allows the sound only for a player that a tap started. */}
      <audio preload="auto" ref={audioRef} />
    </>
  )
}

/** The page of a line without a line. A short wait says nothing. */
function WaitForLines({ failure, onRetry, onStop }: { failure: Failure | null; onRetry: () => void; onStop: () => void }) {
  const isSlow = useWait(failure === null) !== 'none'
  const isShown = isSlow || failure !== null
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  useLayoutEffect(() => buttonRef.current?.focus({ preventScroll: true }), [failure])

  return (
    <ExerciseSheet
      bar={
        <Button
          aria-disabled={failure ? undefined : true}
          className={cn(LARGE_BUTTON, !failure && 'opacity-45')}
          data-part="main"
          onClick={failure ? onRetry : undefined}
          ref={buttonRef}
          variant="primary"
        >
          {failure ? 'Try again' : 'Check'}
          <KeyHint>enter</KeyHint>
        </Button>
      }
      header={<ReviewHeader cardsDone={0} cardsInRound={isShown ? LINES_IN_ROUND : 0} onStop={onStop} unit="line" />}
      shown={[]}
    >
      {(paper) =>
        isShown ? (
          <>
            {failure ? (
              <>
                <ExerciseMessage isError text={failure.message} />
                {failure.help ? <p className="mb-3 text-(--soft) max-tablet:text-[15px] tablet:mb-5">{failure.help}</p> : null}
              </>
            ) : (
              <>
                <div className="max-w-[560px]">
                  <GreyLines />
                </div>
                <ExerciseMessage more={['This takes about 20 seconds, once for each line.']} text="Claude prepares your lines." />
              </>
            )}
            <div aria-hidden="true" className={PAPER_ROWS} style={{ width: paperWidth(paper) }}>
              {Array.from({ length: paper.rows }, (_, index) => (
                <span className="flex" key={index} style={{ height: paper.size }}>
                  <EmptySquares count={paper.columns} size={paper.size} />
                </span>
              ))}
            </div>
          </>
        ) : null
      }
    </ExerciseSheet>
  )
}
