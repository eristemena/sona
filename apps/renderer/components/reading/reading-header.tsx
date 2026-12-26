import { ArrowLeft, Ellipsis, Pencil } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

import { SPEED_OPTIONS } from '../../lib/speed-options'
import { Button } from '../ui/button'
import { ChoiceButtons } from '../ui/choice-buttons'
import { KoreanText } from '../ui/korean-text'
import { Switch } from '../ui/switch'

interface ReadingHeaderProps {
  title: string
  level: string | undefined
  /** On a phone the place stands here: "7/30", "Loading..." or "finished". */
  placeText: string
  /** On a phone it stands in the menu. Null while the lesson is loading. */
  speed: SpeechSpeed | null
  squares: boolean
  onBack: () => void
  onEdit: (() => void) | undefined
  onSpeedChange: (speed: SpeechSpeed) => void
  onSquaresChange: (squares: boolean) => void
}

export function ReadingHeader(props: ReadingHeaderProps) {
  const { level, onBack, onEdit, onSquaresChange, placeText, squares, title } = props

  // Only a long name gets shorter. What stands beside it never gets narrower than its content.
  return (
    <header className="relative z-30 grid h-[60px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-x-3 border-b border-(--line) bg-(--paper) px-1.5 tablet:h-16 tablet:px-6 desktop:px-8">
      <Button aria-label="Back to library" className="min-w-max justify-self-start font-medium" onClick={onBack} variant="plain">
        <ArrowLeft aria-hidden="true" className="size-5" />
        <span className="hidden tablet:inline">Library</span>
      </Button>

      <h1 className="truncate font-ko text-[18px] font-bold tablet:text-[20px]">
        <KoreanText>{title}</KoreanText>
      </h1>

      <div className="hidden min-w-max items-center gap-4 justify-self-end text-(--soft) tablet:flex">
        <div className="flex items-center gap-1 whitespace-nowrap text-(--ink)">
          <span aria-hidden="true">Squares</span>
          <Switch checked={squares} label="Squares" onChange={onSquaresChange} size="small" />
        </div>
        {level ? (
          <span className="shrink-0" lang="ko">
            {level}
          </span>
        ) : null}
        {onEdit ? (
          <Button className="font-medium text-(--soft)" onClick={onEdit} variant="plain">
            <Pencil aria-hidden="true" className="size-4" />
            Edit
          </Button>
        ) : null}
      </div>

      <div className="flex items-center justify-self-end text-(--soft) tablet:hidden">
        <p className="whitespace-nowrap">{placeText}</p>
        <PhoneMenu {...props} />
      </div>
    </header>
  )
}

function PhoneMenu({ onEdit, onSpeedChange, onSquaresChange, speed, squares }: ReadingHeaderProps) {
  const [isOpen, setIsOpen] = useState(false)
  const areaRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const onPointerDown = (event: PointerEvent) => {
      if (!areaRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // The word note stays open.
        event.preventDefault()
        setIsOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [isOpen])

  return (
    <div ref={areaRef}>
      <button
        aria-expanded={isOpen}
        aria-label="More"
        className="grid size-11 place-items-center rounded-[3px] hover:bg-(--gridlo)"
        onClick={() => setIsOpen(!isOpen)}
        ref={buttonRef}
        type="button"
      >
        <Ellipsis aria-hidden="true" className="size-[22px]" />
      </button>
      {isOpen ? (
        <div className="absolute right-3 top-[54px] w-[288px] border border-(--ink) bg-(--paper) px-4 py-1 font-semibold text-(--ink)">
          <div className="flex min-h-[52px] items-center justify-between">
            <span aria-hidden="true">Squares</span>
            <Switch checked={squares} label="Squares" onChange={onSquaresChange} />
          </div>
          {speed ? (
            <div className="flex min-h-[60px] items-center justify-between border-t border-(--gridlo)">
              <span aria-hidden="true">Speed</span>
              <ChoiceButtons className="font-normal" label="Speed" onChange={onSpeedChange} options={SPEED_OPTIONS} value={speed} />
            </div>
          ) : null}
          {onEdit ? (
            <button
              className="block min-h-[52px] w-full border-t border-(--gridlo) text-left"
              onClick={onEdit}
              type="button"
            >
              Edit lesson
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
