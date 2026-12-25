'use client'

import { ArrowLeft, Pencil } from 'lucide-react'
import { useEffect, useMemo } from 'react'

import type { ReadingBlock } from '@sona/domain/content'

import { useKaraokeSync } from '../../lib/use-karaoke-sync'
import { useReadingPlayback } from '../../lib/use-reading-playback'
import { useReadingSession } from '../../lib/use-reading-session'
import { useWordLookup } from '../../lib/use-word-lookup'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { RedCircle } from '../ui/red-circle'
import { ReadingAudioControls } from './reading-audio-controls'
import { WordLookupPopup } from './word-lookup-popup'

interface ReadingViewFallbackBlock {
  id: string
  contentItemId: string
  korean: string
  romanization: string | null
  audioOffset: number | null
  sentenceOrdinal: number
  tokens: ReadingBlock['tokens']
}

interface ReadingViewFallbackMeta {
  itemTitle: string
  difficultyBadge?: string
  provenanceLabel: string
  provenanceDetail: string
}

export function ReadingView({
  contentItemId,
  onBack,
  onEdit,
  fallbackBlocks = [],
  fallbackMeta,
}: {
  contentItemId: string
  onBack: () => void
  onEdit?: () => void
  fallbackBlocks?: ReadingViewFallbackBlock[]
  fallbackMeta?: ReadingViewFallbackMeta
}) {
  const {
    session,
    progress,
    audioAsset,
    activeBlock,
    isLoadingSession,
    errorMessage,
    updateProgress,
    persistProgress,
    selectBlock,
    refreshActiveBlockAudio,
    reloadSession,
    closeSession,
  } = useReadingSession(contentItemId)
  const wordLookup = useWordLookup()

  const { highlightedTokenIndex } = useKaraokeSync(activeBlock, audioAsset, progress.currentTimeMs)
  const displayBlocks = session?.blocks ?? fallbackBlocks
  const itemTitle = session?.itemTitle ?? fallbackMeta?.itemTitle ?? 'Lesson'
  const difficultyBadge = fallbackMeta?.difficultyBadge
  const { audioRef, durationMs, playableAudioSrc, pause, play, replay, seek } = useReadingPlayback({
    audioUrl: audioAsset?.state === 'ready' ? audioAsset.audioUrl : null,
    initialTimeMs: progress.currentTimeMs,
    playbackRate: progress.playbackRate,
    fallbackDurationMs: audioAsset?.durationMs ?? null,
    onTimeChange: (currentTimeMs) => {
      updateProgress({ currentTimeMs })
    },
    onPlaybackStateChange: (playbackState) => {
      const shouldPersist = playbackState === 'paused' || playbackState === 'ended'
      updateProgress({ playbackState }, { persist: shouldPersist })
    },
  })

  useEffect(() => {
    if (progress.highlightedTokenIndex !== highlightedTokenIndex) {
      updateProgress({ highlightedTokenIndex })
    }
  }, [highlightedTokenIndex, progress.highlightedTokenIndex, updateProgress])

  const canPlayAudio = audioAsset?.state === 'ready' && Boolean(audioAsset.audioUrl)
  const isAudioUnavailable = audioAsset?.state === 'unavailable' || audioAsset?.state === 'failed'

  return (
    <section aria-label="Reading view" className="flex flex-1 flex-col bg-(--paper)">
      <header className="sticky top-0 z-30 grid min-h-16 shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 border-b border-(--line) bg-(--paper) px-3 tablet:grid-cols-[1fr_minmax(0,auto)_1fr] tablet:px-6 desktop:px-8">
        <Button
          aria-label="Back to library"
          className="justify-self-start font-medium"
          onClick={() => {
            closeSession()
            onBack()
          }}
          variant="plain"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
          Library
        </Button>

        <h1 className="order-last col-span-2 truncate px-2 pb-2.5 font-ko text-[18px] font-bold tablet:order-none tablet:col-span-1 tablet:px-0 tablet:pb-0 tablet:text-[20px]">
          {itemTitle}
        </h1>

        <div className="flex items-center gap-3 justify-self-end text-(--soft)">
          {difficultyBadge ? <span lang="ko">{difficultyBadge}</span> : null}
          {onEdit ? (
            <Button className="font-medium text-(--soft)" onClick={onEdit} variant="plain">
              <Pencil aria-hidden="true" className="size-4" />
              Edit
            </Button>
          ) : null}
        </div>
      </header>

      <div className="mx-auto w-full max-w-[860px] flex-1 px-3.5 py-6 tablet:px-10 tablet:py-10">
        {errorMessage ? (
          <LoadError className="mb-8" message={errorMessage} onRetry={reloadSession} />
        ) : isLoadingSession && displayBlocks.length === 0 ? (
          <Loading className="h-[40vh]" />
        ) : !isLoadingSession && displayBlocks.length === 0 ? (
          <p className="text-(--soft)">This lesson has no sentences.</p>
        ) : null}

        <div className="space-y-3 tablet:space-y-4">
          {displayBlocks.map((block) => {
            const isActive = block.id === activeBlock?.id

            return (
              <div
                className={isActive ? 'text-(--ink)' : 'text-(--dim)'}
                key={block.id}
                onClick={() => {
                  if (!isActive) {
                    selectBlock(block.id, { persist: true })
                  }
                }}
              >
                <ReadingBlockText
                  block={block}
                  highlightedTokenIndex={isActive ? highlightedTokenIndex : null}
                  onTokenClick={({ anchorElement, token, tokenIndex }) => {
                    if (!isActive) {
                      selectBlock(block.id, { persist: true })
                    }

                    void wordLookup.openLookup({
                      anchorElement,
                      blockId: block.id,
                      sentenceContext: block.korean,
                      token,
                      tokenIndex,
                    })
                  }}
                  tappedTokenIndex={
                    wordLookup.target?.blockId === block.id ? wordLookup.target.tokenIndex : null
                  }
                />
                {block.romanization ? (
                  <p className="px-1.5 text-(--soft)">{block.romanization}</p>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>

      <ReadingAudioControls
        currentTimeMs={progress.currentTimeMs}
        disabled={!canPlayAudio}
        durationMs={durationMs}
        isUnavailable={isAudioUnavailable}
        onPause={() => {
          pause()
          persistProgress({ playbackState: 'paused' })
        }}
        onPlay={() => {
          void play()
        }}
        onRateChange={(playbackRate) => {
          updateProgress({ playbackRate }, { persist: true })
        }}
        onReplay={() => {
          replay()
          persistProgress({ playbackState: 'playing', currentTimeMs: 0 })
        }}
        onRetry={refreshActiveBlockAudio}
        onSeek={(currentTimeMs) => {
          seek(currentTimeMs)
          persistProgress({ currentTimeMs, highlightedTokenIndex })
        }}
        playbackRate={progress.playbackRate}
        playbackState={progress.playbackState}
        unavailableReason={audioAsset?.failureMessage}
      />

      <audio
        ref={audioRef}
        preload="metadata"
        src={audioAsset?.state === 'ready' ? (playableAudioSrc ?? undefined) : undefined}
      />
      {wordLookup.target ? <WordLookupPopup lookup={wordLookup} target={wordLookup.target} /> : null}
    </section>
  )
}

function ReadingBlockText({
  block,
  highlightedTokenIndex,
  onTokenClick,
  tappedTokenIndex,
}: {
  block: ReadingBlock
  highlightedTokenIndex: number | null
  onTokenClick: (input: { anchorElement: HTMLElement; token: string; tokenIndex: number }) => void
  tappedTokenIndex: number | null
}) {
  const segments = useMemo(() => buildReadingSegments(block), [block])

  return (
    <p className="px-1.5 font-ko text-[22px] leading-[1.75] desktop:text-[31px]" lang="ko">
      {segments.length === 0 ? block.korean : null}
      {segments.map((segment) => {
        if (segment.type === 'gap') {
          return <span key={segment.key}>{segment.value}</span>
        }

        const isHighlighted = highlightedTokenIndex === segment.tokenIndex

        return (
          <button
            className={cn(
              'relative -mx-[3px] border border-transparent px-[3px] leading-[1.45] focus-visible:outline-offset-0',
              isHighlighted ? 'border-(--hlb) bg-(--hl) text-(--on-hl)' : 'hover:text-(--red)',
            )}
            data-highlighted={isHighlighted ? 'true' : undefined}
            data-token-index={segment.tokenIndex}
            key={segment.key}
            onClick={(event) => {
              onTokenClick({
                anchorElement: event.currentTarget,
                token: segment.value,
                tokenIndex: segment.tokenIndex,
              })
            }}
            type="button"
          >
            {segment.value}
            {tappedTokenIndex === segment.tokenIndex ? <RedCircle /> : null}
          </button>
        )
      })}
    </p>
  )
}

function buildReadingSegments(block: ReadingBlock): Array<
  | { key: string; type: 'gap'; value: string }
  | { key: string; type: 'token'; tokenIndex: number; value: string }
> {
  if (block.tokens.length === 0) {
    return []
  }

  const segments: Array<{ key: string; type: 'gap'; value: string } | { key: string; type: 'token'; tokenIndex: number; value: string }> = []
  let cursor = 0

  for (const token of block.tokens) {
    const tokenText = token.surface
    const tokenStart = block.korean.indexOf(tokenText, cursor)

    if (tokenStart === -1) {
      return []
    }

    if (tokenStart > cursor) {
      segments.push({
        key: `gap-${cursor}`,
        type: 'gap',
        value: block.korean.slice(cursor, tokenStart),
      })
    }

    segments.push({
      key: `token-${token.index}`,
      type: 'token',
      tokenIndex: token.index,
      value: tokenText,
    })

    cursor = tokenStart + tokenText.length
  }

  if (cursor < block.korean.length) {
    segments.push({
      key: `gap-${cursor}`,
      type: 'gap',
      value: block.korean.slice(cursor),
    })
  }

  return segments
}
