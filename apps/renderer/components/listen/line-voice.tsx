import { Pause, Play } from 'lucide-react'

import { SPEED_OPTIONS } from '../../lib/speed-options'
import type { BuildVoice } from '../../lib/use-build-voice'
import { cn } from '../../lib/utils'
import { ChoiceButtons } from '../ui/choice-buttons'
import { KeyHint } from '../ui/key-hint'

/** The yellow button of the voice. */
export function PlayCircle({ className, isOn }: { className?: string; isOn: boolean }) {
  const Icon = isOn ? Pause : Play
  return (
    <span
      aria-hidden="true"
      className={cn('grid shrink-0 place-items-center rounded-full bg-(--hl) text-(--on-hl)', className)}
    >
      <Icon className={cn('size-[46%]', !isOn && 'translate-x-[6%]')} fill="currentColor" strokeWidth={0} />
    </span>
  )
}

/** The voice at the bottom of a line. It is there in each step after the first tap. */
export function LineVoice({
  isFirstListen,
  onSpeedChange,
  voice: { isOn, isSlow, speed, status, toggle },
}: {
  isFirstListen: boolean
  onSpeedChange: BuildVoice['changeSpeed']
  voice: BuildVoice
}) {
  const name = isOn ? 'Pause' : isFirstListen || status === 'paused' ? 'Play' : 'Hear it again'
  const now = SPEED_OPTIONS.find(({ value }) => value === speed)!
  const other = SPEED_OPTIONS.find(({ value }) => value !== speed)!

  return (
    <div
      aria-label="Voice"
      className="sheet flex w-[104px] shrink-0 flex-col items-center justify-end pb-0.5 low:w-[152px] low:flex-row low:justify-center low:gap-2 low:pb-0 low:max-[359px]:w-[142px] tablet:w-[396px] tablet:flex-row tablet:justify-between tablet:px-5 tablet:pb-0 desktop:w-[456px] desktop:px-7"
      role="group"
    >
      <button
        className="flex min-w-0 items-center rounded-full text-left font-semibold leading-tight tablet:gap-3.5 tablet:rounded-[3px] tablet:text-[17px] desktop:gap-[18px]"
        data-part="voice"
        onClick={toggle}
        type="button"
      >
        <PlayCircle className="size-[52px] low:size-12 tablet:size-[66px]" isOn={isOn} />
        <span className="whitespace-nowrap max-tablet:sr-only">
          {isSlow ? (
            <>
              <span className="max-tablet:hidden">Loading...</span>
              <span className="sr-only"> Pause</span>
            </>
          ) : (
            name
          )}
          <span className="mt-1 block">
            <KeyHint>H</KeyHint>
          </span>
        </span>
      </button>

      <ChoiceButtons
        className="max-tablet:hidden [&>label]:px-3.5"
        label="Speed"
        onChange={onSpeedChange}
        options={SPEED_OPTIONS}
        value={speed}
      />
      <button
        aria-label={`Speed: ${now.label}`}
        className="grid h-11 w-[74px] place-items-center text-[15px] font-semibold tablet:hidden"
        onClick={() => onSpeedChange(other.value)}
        type="button"
      >
        <span className="grid h-[34px] w-full place-items-center rounded-[3px] border-[1.5px] border-(--edge) low:h-11">
          {now.label}
        </span>
      </button>
    </div>
  )
}
