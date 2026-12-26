'use client'

import { useEffect, useRef, useState } from 'react'

import type { LessonCards, ReadingBlock, ReadingSessionSnapshot } from '@sona/domain/content'

import { useCoveredHeight } from '../../lib/use-covered-height'
import { useLessonPlayer, type LessonPlayer } from '../../lib/use-lesson-player'
import { useReadingSession } from '../../lib/use-reading-session'
import { useWait } from '../../lib/use-wait'
import { useWordLookup } from '../../lib/use-word-lookup'
import { useWordSound } from '../../lib/use-word-sound'
import { LoadError } from '../ui/error-message'
import { KoreanText } from '../ui/korean-text'
import { PenLine } from '../ui/pen-line'
import { AudioBar } from './audio-bar'
import { LessonText } from './lesson-text'
import { ReadingHeader } from './reading-header'
import { WordNote } from './word-note'

interface ReadingViewProps {
  contentItemId: string
  onBack: () => void
  onEdit?: (() => void) | undefined
  /** What the Library knows already. */
  title?: string | undefined
  level?: string | undefined
}

export function ReadingView({ contentItemId, level, onBack, onEdit, title }: ReadingViewProps) {
  const { errorMessage, reloadSession, session } = useReadingSession(contentItemId)
  const [chosenSquares, setChosenSquares] = useState<boolean | null>(null)

  const page = {
    title: session?.itemTitle ?? title ?? 'Lesson',
    level,
    squares: chosenSquares ?? session?.squares ?? true,
    onBack,
    onEdit,
    onSquaresChange(squares: boolean) {
      setChosenSquares(squares)
      // The switch works also when this is not saved.
      window.sona?.settings.saveReadingPreferences({ squares }).catch(() => undefined)
    },
  }

  return session ? (
    <PlayingLesson key={contentItemId} page={page} session={session} />
  ) : (
    <LessonPage
      {...page}
      blocks={[]}
      isLoading={!errorMessage}
      loadError={errorMessage ? { message: errorMessage, onRetry: reloadSession } : null}
      player={null}
    />
  )
}

interface PageProps {
  title: string
  level: string | undefined
  squares: boolean
  onBack: () => void
  onEdit: (() => void) | undefined
  onSquaresChange: (squares: boolean) => void
}

function PlayingLesson({ page, session }: { page: PageProps; session: ReadingSessionSnapshot }) {
  const player = useLessonPlayer(session)

  return (
    <>
      <LessonPage {...page} blocks={session.blocks} cards={session.cards} player={player} />
      <audio {...player.audioProps} preload="auto" />
    </>
  )
}

function LessonPage({
  blocks,
  cards,
  isLoading = false,
  loadError = null,
  player,
  ...page
}: PageProps & {
  blocks: ReadingBlock[]
  cards?: LessonCards | undefined
  isLoading?: boolean
  loadError?: { message: string; onRetry: () => void } | null
  player: LessonPlayer | null
}) {
  const wordLookup = useWordLookup()
  const wordSound = useWordSound(wordLookup.target)
  const noteRef = useRef<HTMLElement | null>(null)
  const coveredHeight = useCoveredHeight(noteRef, wordLookup.isOpen)
  const wait = useWait(player?.status === 'waiting')

  // One voice at a time: Listen pauses the lesson, and Play stops the word.
  const isLessonOn = player?.isOn ?? false
  const stopWord = wordSound.stop
  useEffect(() => {
    if (isLessonOn) {
      stopWord()
    }
  }, [isLessonOn, stopWord])

  function listenToWord() {
    if (isLessonOn) {
      player?.pause()
    }
    void wordSound.play()
  }

  const isFinished = player?.status === 'finished'
  const place = (separator: string) =>
    wait !== 'none' ? 'Loading...' : isFinished ? 'finished' : player && blocks.length > 0 ? `${player.index + 1}${separator}${blocks.length}` : ''

  return (
    <section aria-label="Reading view" className="flex h-dvh flex-col bg-(--paper)">
      <ReadingHeader {...page} placeText={place('/')} />

      <div className="relative mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 desktop:grid desktop:grid-cols-[minmax(0,930px)_minmax(360px,1fr)]">
        <LessonText
          blocks={blocks}
          coveredHeight={coveredHeight}
          currentBlockId={player?.blockId ?? null}
          inSquares={page.squares}
          onChoose={(blockId, shouldPlay) => player?.choose(blockId, shouldPlay)}
          onOpenWord={(word) => void wordLookup.openLookup(word)}
          spokenTokenIndex={player?.spokenTokenIndex ?? null}
          tappedWord={wordLookup.target}
        >
          {loadError ? (
            <LoadError className="mb-8" message={loadError.message} onRetry={loadError.onRetry} />
          ) : isLoading ? (
            <EmptyRows />
          ) : blocks.length === 0 ? (
            <p className="text-(--soft)">This lesson has no sentences.</p>
          ) : cards ? (
            <CardsLine cards={cards} />
          ) : null}
        </LessonText>
        <WordNote lookup={wordLookup} onListen={listenToWord} ref={noteRef} sound={wordSound} />
      </div>

      <AudioBar
        blockIds={blocks.map(({ id }) => id)}
        isLongWait={wait === 'long'}
        noteHeight={coveredHeight}
        placeText={place(' of ')}
        player={player}
      />
    </section>
  )
}

/** What the red lines are, and which words did not fit. */
function CardsLine({ cards: { missing, wordCount } }: { cards: LessonCards }) {
  return (
    <p className="mb-3.5 text-(--soft) max-tablet:text-[16px] tablet:mb-[18px] tablet:ml-[62px]">
      Words with a{' '}
      <span className="relative inline-block text-(--ink)">
        red line
        <PenLine className="-bottom-1 left-0 h-[5px] w-full" />
      </span>{' '}
      are from your cards.
      {missing.length > 0 ? (
        <>
          {` ${wordCount - missing.length} of ${wordCount} words are in this lesson. Not here: `}
          <b className="font-ko text-(--ink)">
            <KoreanText>{missing.join(', ')}</KoreanText>
          </b>
        </>
      ) : null}
    </p>
  )
}

/** The lesson is on its way. */
function EmptyRows() {
  return (
    <div className="after-a-moment space-y-[11px] tablet:ml-[62px]" role="status">
      <span className="sr-only">Loading...</span>
      {Array.from({ length: 8 }, (_, row) => (
        <div className="flex max-w-[801px] overflow-hidden" key={row}>
          {Array.from({ length: 20 }, (_, column) => (
            <i className="-mr-px size-[41px] shrink-0 border border-(--gridlo)" key={column} />
          ))}
        </div>
      ))}
    </div>
  )
}
