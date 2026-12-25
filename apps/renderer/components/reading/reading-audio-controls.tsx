'use client'

import { Pause, Play, RotateCcw } from 'lucide-react'

import type { ReadingPlaybackState } from '@sona/domain/content'

import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ErrorMessage } from '../ui/error-message'

interface ReadingAudioControlsProps {
  playbackState: ReadingPlaybackState
  playbackRate: number
  currentTimeMs: number
  durationMs: number
  disabled: boolean
  isUnavailable: boolean
  unavailableReason?: string | undefined
  onPause: () => void
  onPlay: () => void
  onRateChange: (playbackRate: number) => void
  onReplay: () => void
  onRetry?: () => void
  onSeek: (nextTimeMs: number) => void
}

const PLAYBACK_RATES = [0.75, 1, 1.25] as const
const FOCUS = 'focus-visible:outline-(--bar-text)'

export function ReadingAudioControls(props: ReadingAudioControlsProps) {
  const isPlaying = props.playbackState === 'playing' || props.playbackState === 'buffering'
  const isOff = props.disabled || props.isUnavailable
  const isLoading = props.disabled && !props.isUnavailable
  const sliderMax = Math.max(props.durationMs, props.currentTimeMs, 0)
  const activePlaybackRate = PLAYBACK_RATES.reduce((closest, candidate) => {
    return Math.abs(candidate - props.playbackRate) < Math.abs(closest - props.playbackRate) ? candidate : closest
  }, PLAYBACK_RATES[0])

  return (
    <section aria-label="Reading audio controls" className="sticky bottom-0 z-20">
      {props.isUnavailable ? (
        <div className="flex min-h-[60px] items-center justify-between gap-4 border-t border-(--line) bg-(--paper) px-5 py-2 desktop:px-10">
          <ErrorMessage
            help={props.unavailableReason?.includes('aved audio') ? null : 'Saved audio still plays.'}
          >
            {props.unavailableReason ?? 'There is no audio for this sentence.'}
          </ErrorMessage>
          {props.onRetry ? <Button onClick={props.onRetry}>Try again</Button> : null}
        </div>
      ) : null}

      <div className="flex min-h-[78px] flex-wrap items-center gap-2 bg-(--bar) px-4 max-[359px]:py-3 text-(--bar-text) tablet:min-h-[88px] tablet:gap-4 tablet:px-8 desktop:px-10">
        <button
          aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
          className={cn(
            'grid size-[52px] shrink-0 place-items-center rounded-full bg-(--hl) text-(--on-hl) disabled:opacity-45 tablet:size-[60px]',
            FOCUS,
          )}
          disabled={isOff}
          onClick={isPlaying ? props.onPause : props.onPlay}
          type="button"
        >
          {isPlaying ? (
            <Pause aria-hidden="true" className="size-6" fill="currentColor" strokeWidth={0} />
          ) : (
            <Play aria-hidden="true" className="ml-1 size-6" fill="currentColor" strokeWidth={0} />
          )}
        </button>
        <button
          aria-label="Replay sentence"
          className={cn('grid size-11 shrink-0 place-items-center disabled:opacity-45', FOCUS)}
          disabled={isOff}
          onClick={props.onReplay}
          type="button"
        >
          <RotateCcw aria-hidden="true" className="size-[22px]" />
        </button>

        {isLoading ? (
          <p className="after-a-moment min-w-0 flex-1" role="status">
            Loading...
          </p>
        ) : (
          <input
            aria-label="Audio progress"
            className={cn('h-11 min-w-[60px] flex-1 accent-(--hl) disabled:opacity-45', FOCUS)}
            disabled={isOff || props.durationMs <= 0}
            max={sliderMax}
            min={0}
            onChange={(event) => props.onSeek(Number(event.target.value))}
            step={50}
            type="range"
            value={Math.min(props.currentTimeMs, sliderMax)}
          />
        )}

        <div aria-label="Speed" className="flex shrink-0" role="group">
          {PLAYBACK_RATES.map((rate) => {
            const isActive = activePlaybackRate === rate

            return (
              <button
                aria-pressed={isActive}
                className={cn(
                  '-ml-px h-11 min-w-11 border border-(--bar-line) px-1 text-[14px] first:ml-0 tablet:px-4 tablet:text-[16px]',
                  FOCUS,
                  isActive && 'bg-(--bar-text) font-semibold text-(--on-hl)',
                )}
                key={rate}
                onClick={() => props.onRateChange(rate)}
                type="button"
              >
                {rate}×
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
