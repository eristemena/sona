'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { LessonCards, ReadingBlock, ReadingSessionSnapshot } from '@sona/domain/content'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import { isPageKey } from '../../lib/page-key'
import { useCoveredHeight } from '../../lib/use-covered-height'
import { useLessonPlayer, type LessonPlayer } from '../../lib/use-lesson-player'
import { useLineBreakdown } from '../../lib/use-line-breakdown'
import { useLineMeaning } from '../../lib/use-line-meaning'
import { useReadingSession } from '../../lib/use-reading-session'
import { useWait } from '../../lib/use-wait'
import { useWordLookup } from '../../lib/use-word-lookup'
import { useWordSound } from '../../lib/use-word-sound'
import { LoadError } from '../ui/error-message'
import { KoreanText } from '../ui/korean-text'
import { PenLine } from '../ui/pen-line'
import { AudioBar } from './audio-bar'
import { LineBreakdown } from './line-breakdown'
import { MeaningNote } from './meaning-note'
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
      <LessonPage {...page} blocks={session.blocks} cards={session.cards} language={session.language} player={player} />
      <audio {...player.audioProps} preload="auto" />
    </>
  )
}

function LessonPage({
  blocks,
  cards,
  isLoading = false,
  language = 'en',
  loadError = null,
  player,
  ...page
}: PageProps & {
  blocks: ReadingBlock[]
  cards?: LessonCards | undefined
  isLoading?: boolean
  /** Of the meanings. The lesson keeps it while it is open. */
  language?: MeaningLanguage
  loadError?: { message: string; onRetry: () => void } | null
  player: LessonPlayer | null
}) {
  const currentBlockId = player?.blockId ?? null
  const lineMeaning = useLineMeaning(blocks, currentBlockId, language)
  const meaning = lineMeaning.note
  const isMeaningOpen = meaning !== null
  const breakdown = useLineBreakdown(blocks, currentBlockId, language, lineMeaning)
  const wordLookup = useWordLookup(language, lineMeaning.textOf)
  const wordSound = useWordSound(wordLookup.target)
  const noteRef = useRef<HTMLElement | null>(null)
  const meaningButtonRef = useRef<HTMLButtonElement | null>(null)
  const coveredHeight = useCoveredHeight(noteRef, wordLookup.isOpen || isMeaningOpen)
  const wait = useWait(player?.status === 'waiting')

  // One voice at a time: Listen pauses the lesson, and Play stops the word.
  const isLessonOn = player?.isOn ?? false
  const stopWord = wordSound.stop
  useEffect(() => {
    if (isLessonOn) {
      stopWord()
    }
  }, [isLessonOn, stopWord])

  // The learner reads the meaning now, so the voice does not go on by itself. Without Korean there is nothing to read.
  const heldBlockId = meaning && meaning.kind !== 'no-korean' ? currentBlockId : null
  const holdAfter = player?.holdAfter
  useEffect(() => holdAfter?.(heldBlockId), [heldBlockId, holdAfter])

  const goesOn = player?.keepPlaying === true && !player.isLast
  const voiceText = !goesOn
    ? null
    : player.status === 'holding'
      ? 'The voice waits here. Play goes on to the next line.'
      : player.isOn
        ? 'The voice stops after this line.'
        : null

  /** What has the focus in the note goes away. The voice can also do that, with the next line. */
  const saveFocus = useCallback(() => {
    if (noteRef.current?.contains(document.activeElement)) {
      meaningButtonRef.current?.focus({ preventScroll: true })
    }
  }, [])

  function retryMeaning() {
    // The button goes away.
    saveFocus()
    lineMeaning.open()
  }

  function toggleMeaning() {
    if (isMeaningOpen) {
      lineMeaning.close()
      return
    }
    saveFocus()
    wordLookup.dismissLookup()
    lineMeaning.open()
  }

  /** The button of the breakdown, and the key B, also while no meaning is open. */
  function toggleBreakdown() {
    const kind = breakdown.view?.kind
    if (kind === 'writing' || kind === 'nothing' || kind === 'too-long') {
      return
    }
    noteRef.current?.scrollTo?.({ top: 0 })
    if (kind === 'open') {
      breakdown.close()
      return
    }
    breakdown.open()
    if (!isMeaningOpen) {
      toggleMeaning()
    } else if (meaning.kind === 'failed') {
      retryMeaning()
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const press = isMeaningKey(event) ? toggleMeaning : isBreakdownKey(event) ? toggleBreakdown : null
      if (press && isPageKey(event) && currentBlockId) {
        event.preventDefault()
        press()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })

  function listenToWord() {
    if (isLessonOn) {
      player?.pause()
    }
    void wordSound.play()
  }

  const currentBlock = blocks.find(({ id }) => id === currentBlockId)
  const isFinished = player?.status === 'finished'
  const place = (separator: string) =>
    wait !== 'none' ? 'Loading...' : isFinished ? 'finished' : player && blocks.length > 0 ? `${player.index + 1}${separator}${blocks.length}` : ''

  return (
    <section aria-label="Reading view" className="flex h-full flex-col bg-(--paper)">
      <ReadingHeader
        {...page}
        onSpeedChange={(speed) => player?.changeSpeed(speed)}
        placeText={place('/')}
        speed={player?.speed ?? null}
      />

      <div className="relative mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 desktop:grid desktop:grid-cols-[minmax(0,930px)_minmax(360px,1fr)]">
        <LessonText
          blocks={blocks}
          coveredHeight={coveredHeight}
          currentBlockId={currentBlockId}
          inSquares={page.squares}
          isMeaningOpen={isMeaningOpen}
          onChoose={(blockId, shouldPlay) => player?.choose(blockId, shouldPlay)}
          onOpenWord={(word) => {
            lineMeaning.close()
            void wordLookup.openLookup(word)
          }}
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
        <WordNote
          breakdown={
            breakdown.view && currentBlock ? (
              <LineBreakdown
                isJustThere={breakdown.isJustThere}
                // Another line has nothing of this one, also not its focus.
                key={currentBlock.id}
                korean={currentBlock.korean}
                language={language}
                onMakeAgain={() => void breakdown.makeAgain()}
                onRemove={saveFocus}
                onToggle={toggleBreakdown}
                remake={breakdown.remake}
                view={breakdown.view}
                voiceText={voiceText}
              />
            ) : null
          }
          isTall={breakdown.isWanted}
          meaning={
            meaning && (
              <MeaningNote
                isBreakdownNext={breakdown.isWanted}
                language={language}
                note={meaning}
                onRemove={saveFocus}
                onRetry={retryMeaning}
                voiceText={voiceText}
              />
            )
          }
          language={language}
          lookup={wordLookup}
          onCloseMeaning={lineMeaning.close}
          onListen={listenToWord}
          onRemoveMeaning={saveFocus}
          ref={noteRef}
          sound={wordSound}
        />
      </div>

      <AudioBar
        blockIds={blocks.map(({ id }) => id)}
        meaningButtonRef={meaningButtonRef}
        isMeaningOpen={isMeaningOpen}
        isLongWait={wait === 'long'}
        noteHeight={coveredHeight}
        onToggleMeaning={toggleMeaning}
        placeText={place(' of ')}
        player={player}
      />
    </section>
  )
}

/** With a Korean keyboard, the same key gives ㄷ, or only its place. */
const isMeaningKey = ({ code, key }: KeyboardEvent) =>
  ['e', 'ㄷ', 'ㄸ'].includes(key.toLowerCase()) || (key === 'Process' && code === 'KeyE')
const isBreakdownKey = ({ code, key }: KeyboardEvent) =>
  ['b', 'ㅠ'].includes(key.toLowerCase()) || (key === 'Process' && code === 'KeyB')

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
