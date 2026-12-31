'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { BuildRound } from '@sona/domain/content/build-line'

import { usePageTitle } from '../../lib/use-page-title'
import { explainError, NOT_READY_MESSAGE } from '../../lib/web-api'
import { ReviewHeader } from '../review/review-header'
import { LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { LineRound } from './line-round'
import { NoLines, RoundEnd } from './listen-end'

interface ListenScreenProps {
  onRead: (contentItemId: string) => void
  /** A round uses the full page. It has its own way back. */
  onRoundOpenChange: (isOpen: boolean) => void
  /** Back to Today. */
  onStop: () => void
}

/** Hear a line, then put its words in the order of the voice. The server keeps the round until its end. */
export function ListenScreen({ onRead, onRoundOpenChange, onStop }: ListenScreenProps) {
  usePageTitle('Listen and build')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [round, setRound] = useState<BuildRound | null>(null)
  const [isDone, setIsDone] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [failure, setFailure] = useState<string | null>(null)
  const isOpen = useRef(true)

  const load = useCallback(async (before: BuildRound | null) => {
    setIsLoading(true)
    setFailure(null)
    try {
      if (!window.sona?.listen) {
        throw new Error(NOT_READY_MESSAGE)
      }
      const next = await window.sona.listen.getRound({
        without: before?.lines.map(({ blockId }) => blockId) ?? [],
        language: 'chosen',
      })
      if (!isOpen.current) {
        return
      }
      if (before && next.lines.length === 0) {
        // The lines were deleted in the meantime.
        setRound({ ...before, more: 0 })
      } else {
        setRound(next)
        setIsDone(false)
      }
    } catch (error) {
      if (isOpen.current) {
        setFailure(explainError(error, 'The lines could not be loaded.'))
      }
    } finally {
      if (isOpen.current) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    isOpen.current = true
    void load(null)
    return () => {
      isOpen.current = false
    }
  }, [load])

  const isRoundOpen = round ? !isDone && round.lines.length > 0 : isLoading
  // Before the page is painted, so the menu does not show for a moment.
  useLayoutEffect(() => {
    onRoundOpenChange(isRoundOpen)
    return () => onRoundOpenChange(true)
  }, [isRoundOpen, onRoundOpenChange])

  return (
    <>
      {!round && failure ? (
        <section className="sheet px-5 py-7 tablet:px-10 tablet:py-9">
          <h1 className="title mb-5">Listen and build</h1>
          <LoadError message={failure} onRetry={() => void load(null)} />
        </section>
      ) : !round ? (
        <section aria-label="Listen and build" className="flex min-h-0 flex-1 flex-col">
          <ReviewHeader cardsDone={0} cardsInRound={0} onStop={onStop} unit="line" />
          <Loading className="sheet mt-1 flex-1" />
        </section>
      ) : round.lines.length === 0 ? (
        // Nothing was heard yet. Today does not show the way here then.
        <NoLines
          button="Back to Today"
          help="Play a lesson first. Its lines come here."
          name="Listen and build"
          onPress={onStop}
          title="No lines to build yet."
        />
      ) : isDone ? (
        <RoundEnd
          failure={failure}
          isStarting={isLoading}
          lines={round.lines.length}
          more={round.more}
          name="Listen and build"
          offer="Stop here, or hear some more."
          onMore={() => void load(round)}
          onStop={onStop}
        />
      ) : (
        <LineRound
          audioRef={audioRef}
          key={round.id ?? round.lines.map(({ blockId }) => blockId).join()}
          onDone={() => setIsDone(true)}
          onRead={onRead}
          onStop={onStop}
          round={round}
        />
      )}
      {/* It stays for the next round, because a phone allows the sound only for a player that a tap started. */}
      <audio preload="auto" ref={audioRef} />
    </>
  )
}
