import { ArrowRight, ArrowRightToLine, Pause, Play, Repeat1, SkipBack, SkipForward, X } from 'lucide-react'
import { useEffect, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react'

import { AFTER_LINE_OPTIONS } from '../../lib/after-line'
import { SPEED_OPTIONS } from '../../lib/speed-options'
import { useFreeWidth } from '../../lib/use-free-width'
import type { LessonPlayer } from '../../lib/use-lesson-player'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ENGLISH_OF_LINE } from './word-note'

const AFTER_LINE_ICONS = [ArrowRight, ArrowRightToLine, Repeat1]
const FOCUS = 'focus-visible:outline-(--bar-text)'
/** With more squares, or narrower ones, nobody sees a single one. Then there is one normal bar. */
const MAX_SQUARES = 80
const MIN_SQUARE_WIDTH = 4

interface AudioBarProps {
  blockIds: string[]
  englishButtonRef: Ref<HTMLButtonElement>
  isEnglishOpen: boolean
  onToggleEnglish: () => void
  /** How high the word note stands on the bar. 0 when it stands beside the text. */
  noteHeight: number
  /** "7 of 30", "Loading..." or "finished". */
  placeText: string
  /** Null while the lesson itself is loading. */
  player: LessonPlayer | null
  isLongWait: boolean
}

export function AudioBar({
  blockIds,
  englishButtonRef,
  isEnglishOpen,
  isLongWait,
  noteHeight,
  onToggleEnglish,
  placeText,
  player,
}: AudioBarProps) {
  const isOn = player !== null && blockIds.length > 0
  const wantsToPlay = player?.isOn ?? false
  const cannotPlay = !isOn || player.failure !== null
  const index = player?.index ?? -1
  const speed = SPEED_OPTIONS.find(({ value }) => value === player?.speed)
  const otherSpeed = SPEED_OPTIONS.find(({ value }) => value !== player?.speed)!

  return (
    <section aria-label="Reading audio controls" className="relative z-30 shrink-0 bg-(--bar) pb-(--edge-bottom)">
      {player?.failure ? (
        <Strip>
          <p role="alert">
            <span className="font-medium text-(--red)">{player.failure.message}</span>
            {/saved audio/i.test(player.failure.message) ? null : (
              <span className="ml-3 whitespace-nowrap text-(--soft)">Saved audio still plays.</span>
            )}
          </p>
          {player.failure.isLimit ? (
            <button
              aria-label="Close this message"
              className="-mr-3 grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-(--gridlo)"
              onClick={player.closeFailure}
              type="button"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          ) : (
            <Button onClick={player.play}>Try again</Button>
          )}
        </Strip>
      ) : isLongWait ? (
        <Strip>
          <p className="text-(--soft)" role="status">
            New audio can take up to 20 seconds.
          </p>
        </Strip>
      ) : null}

      <div className="flex h-(--bar-row) items-center bg-(--bar) text-(--bar-text) max-tablet:justify-center max-tablet:gap-[clamp(4px,3vw,16px)] tablet:gap-1.5 tablet:px-6 desktop:px-7">
        <BarButton disabled={!isOn || (index <= 0 && player.status === 'idle')} label="Previous sentence" onClick={player?.previous}>
          <SkipBack aria-hidden="true" className="size-[22px]" />
        </BarButton>
        <button
          aria-label={wantsToPlay ? 'Pause' : 'Play'}
          className={cn(
            'mx-1 grid size-[50px] shrink-0 place-items-center rounded-full bg-(--hl) text-(--on-hl) disabled:opacity-45 tablet:size-[54px]',
            FOCUS,
          )}
          disabled={cannotPlay}
          onClick={wantsToPlay ? player?.pause : player?.play}
          type="button"
        >
          {wantsToPlay ? (
            <Pause aria-hidden="true" className="size-6" fill="currentColor" strokeWidth={0} />
          ) : (
            <Play aria-hidden="true" className="ml-1 size-6" fill="currentColor" strokeWidth={0} />
          )}
        </button>
        <BarButton
          disabled={!isOn || index === blockIds.length - 1}
          label="Next sentence"
          onClick={player?.next}
        >
          <SkipForward aria-hidden="true" className="size-[22px]" />
        </BarButton>
        <AfterLineButton disabled={!isOn} noteHeight={noteHeight} player={player} />

        <SentenceSlider blockIds={blockIds} player={player} />
        {/* Its width is fixed, so the squares do not move when the text changes. */}
        <p aria-hidden="true" className="ml-2 hidden w-[84px] shrink-0 whitespace-nowrap text-center tablet:block">
          {placeText}
        </p>

        <button
          aria-label={ENGLISH_OF_LINE}
          aria-pressed={isEnglishOpen}
          className={cn(
            'h-11 w-[84px] shrink-0 rounded-[3px] border-(--bar-line) font-semibold disabled:opacity-45 tablet:w-[88px] tablet:border desktop:mr-2 desktop:w-24 desktop:text-[16px]',
            FOCUS,
            isEnglishOpen && 'border-(--bar-text) bg-(--bar-text) text-(--on-hl)',
          )}
          disabled={!isOn}
          onClick={onToggleEnglish}
          ref={englishButtonRef}
          type="button"
        >
          English
        </button>
        <div aria-label="Speed" className="ml-1 hidden shrink-0 rounded-[3px] border border-(--bar-line) desktop:flex" role="group">
          {SPEED_OPTIONS.map((option) => (
            <button
              aria-pressed={speed === option}
              className={cn(
                'h-11 min-w-11 px-3.5 text-[16px] disabled:opacity-45',
                FOCUS,
                speed === option && 'bg-(--bar-text) font-semibold text-(--on-hl)',
              )}
              disabled={!isOn}
              key={option.value}
              onClick={() => player?.changeSpeed(option.value)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
        <button
          aria-label={`Speed: ${speed?.label ?? 'loading'}. Change it`}
          className={cn(
            // As wide for "Slow" as for "Normal", so nothing moves on a tap. On a phone, the speed stands in the menu.
            'ml-1 hidden h-11 min-w-[72px] shrink-0 rounded-[3px] border border-(--bar-line) font-semibold disabled:opacity-45 tablet:block desktop:hidden',
            FOCUS,
          )}
          disabled={!isOn}
          onClick={() => player?.changeSpeed(otherSpeed.value)}
          type="button"
        >
          {speed?.label}
        </button>
      </div>
    </section>
  )
}

/** What the voice does at the end of a line. Each click goes to the next choice. */
function AfterLineButton({
  disabled,
  noteHeight,
  player,
}: Pick<AudioBarProps, 'noteHeight' | 'player'> & { disabled: boolean }) {
  const [clicks, setClicks] = useState(0)
  const [isTextOpen, setIsTextOpen] = useState(false)
  const index = Math.max(0, AFTER_LINE_OPTIONS.findIndex(({ value }) => value === player?.keepPlaying))
  const { label, text } = AFTER_LINE_OPTIONS[index]!
  const Icon = AFTER_LINE_ICONS[index]!

  useEffect(() => {
    if (clicks === 0) {
      return
    }
    setIsTextOpen(true)
    const close = window.setTimeout(() => setIsTextOpen(false), 2000)
    return () => window.clearTimeout(close)
  }, [clicks])

  return (
    <div className="shrink-0 max-tablet:order-first">
      <button
        aria-label={`After each line: ${label}. Change it`}
        // As wide for each word, so nothing moves on a click.
        className={cn(
          'flex h-11 min-w-11 items-center justify-center gap-2 border-(--bar-line) disabled:opacity-45 desktop:ml-1.5 desktop:w-[112px] desktop:rounded-[3px] desktop:border',
          FOCUS,
        )}
        disabled={disabled}
        onClick={() => {
          player?.changeKeepPlaying(AFTER_LINE_OPTIONS[(index + 1) % AFTER_LINE_OPTIONS.length]!.value)
          setClicks(clicks + 1)
        }}
        type="button"
      >
        <Icon aria-hidden="true" className="size-[22px] shrink-0" />
        <span className="hidden text-[16px] font-semibold desktop:inline">{label}</span>
      </button>
      {/* A smaller screen has no place for the word on the button. The text never covers a button of the word note. */}
      <p className="pointer-events-none absolute bottom-full left-3 desktop:sr-only" role="status">
        {isTextOpen ? (
          <span
            className="block rounded-[3px] bg-(--bar) px-4 py-2.5 text-(--bar-text)"
            style={{ marginBottom: noteHeight + 8 }}
          >
            {text}
          </span>
        ) : null}
      </p>
    </div>
  )
}

function Strip({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[60px] items-center justify-between gap-4 border-t border-(--line) bg-(--paper) px-5 py-2 tablet:px-8 desktop:px-10">
      {children}
    </div>
  )
}

function BarButton({
  children,
  className,
  disabled,
  label,
  onClick,
}: {
  children: ReactNode
  className?: string
  disabled: boolean
  label: string
  onClick: (() => void) | undefined
}) {
  return (
    <button
      aria-label={label}
      className={cn('grid size-11 shrink-0 place-items-center disabled:opacity-45', FOCUS, className)}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  )
}

/** One square for each sentence. A click or an arrow key goes to a sentence, not to a second inside it. */
function SentenceSlider({ blockIds, player }: Pick<AudioBarProps, 'blockIds' | 'player'>) {
  const total = blockIds.length
  const [widthRef, width] = useFreeWidth<HTMLDivElement>()
  const isOneBar = total > MAX_SQUARES || (width > 0 && width / total < MIN_SQUARE_WIDTH)
  const index = player?.index ?? -1
  const isFinished = player?.status === 'finished'
  const part = isFinished ? 1 : (player?.part ?? 0)
  const goTo = (next: number) => {
    const blockId = blockIds[Math.max(0, Math.min(total - 1, next))]
    if (blockId) {
      player?.choose(blockId)
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowRight: index + 1,
      ArrowUp: index + 1,
      ArrowLeft: index - 1,
      ArrowDown: index - 1,
      Home: 0,
      End: total - 1,
    }[event.key]
    if (next !== undefined) {
      event.preventDefault()
      goTo(next)
    }
  }

  function onClick(event: MouseEvent<HTMLElement>) {
    const square = (event.target as HTMLElement).closest<HTMLElement>('[data-square]')
    const { left, width } = event.currentTarget.getBoundingClientRect()
    goTo(square ? Number(square.dataset.square) : Math.floor(((event.clientX - left) / (width || 1)) * total))
  }

  return (
    <div
      aria-disabled={player ? undefined : true}
      aria-label="Sentence"
      aria-valuemax={Math.max(total, 1)}
      aria-valuemin={1}
      aria-valuenow={Math.max(index + 1, 1)}
      aria-valuetext={`sentence ${index + 1} of ${total}`}
      className={cn('ml-2 hidden h-11 min-w-0 flex-1 cursor-pointer items-center tablet:flex', FOCUS)}
      onClick={onClick}
      onKeyDown={onKeyDown}
      ref={widthRef}
      role="slider"
      tabIndex={player ? 0 : -1}
    >
      {isOneBar ? (
        <span className="block h-3.5 w-full border border-(--bar-line)">
          <span className="block h-full bg-(--hl)" style={{ width: `${((index + part) / total) * 100}%` }} />
        </span>
      ) : (
        blockIds.map((blockId, squareIndex) => {
          const isDone = isFinished || squareIndex < index
          return (
            // The space between two squares belongs to one of them.
            <span className="grid h-11 min-w-1 flex-1 items-center" data-square={squareIndex} key={blockId}>
              <span
                className={cn(
                  'mr-px block h-3.5 border',
                  total <= 40 && 'tablet:mr-0.5 desktop:mr-1',
                  isDone || squareIndex === index ? 'border-(--hl)' : 'border-(--bar-line)',
                  isDone && 'bg-(--hl)',
                )}
              >
                {!isDone && squareIndex === index ? (
                  <span className="block h-full bg-(--hl)" style={{ width: `${part * 100}%` }} />
                ) : null}
              </span>
            </span>
          )
        })
      )}
    </div>
  )
}
