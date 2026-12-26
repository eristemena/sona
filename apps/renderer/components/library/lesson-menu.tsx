import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

import { cn } from '../../lib/utils'
import { KoreanText } from '../ui/korean-text'

interface LessonMenuProps {
  title: string
  onDelete: () => void
  onEdit: () => void
}

/** The height of the open menu, in pixels. */
const MENU_HEIGHT = 100

/** The three dots of a row. */
export function LessonMenu({ onDelete, onEdit, title }: LessonMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [opensUp, setOpensUp] = useState(false)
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
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [isOpen])

  function toggle() {
    // The last rows have no room below.
    const page = buttonRef.current?.closest('main')?.getBoundingClientRect()
    const button = buttonRef.current?.getBoundingClientRect()
    setOpensUp(Boolean(page && button && button.bottom + MENU_HEIGHT > page.bottom))
    setIsOpen(!isOpen)
  }

  function close() {
    setIsOpen(false)
    buttonRef.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      close()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const options = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]')]
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = options.indexOf(document.activeElement as HTMLElement) + step
      options.at(next % options.length)?.focus()
    }
  }

  return (
    <div
      className={cn('relative', isOpen ? 'z-20' : 'z-10')}
      onBlur={(event) => event.currentTarget.contains(event.relatedTarget) || setIsOpen(false)}
      ref={areaRef}
    >
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="grid size-11 place-items-center rounded-[3px] text-(--soft) hover:bg-(--gridlo) hover:text-(--ink)"
        onClick={toggle}
        ref={buttonRef}
        type="button"
      >
        <Ellipsis aria-hidden="true" className="size-5" />
        <span className="sr-only">
          More options for <KoreanText>{title}</KoreanText>
        </span>
      </button>

      {isOpen ? (
        <div
          aria-label={`Options for ${title}`}
          className={cn(
            'absolute right-0 min-w-40 border border-(--ink) bg-(--paper) p-1 font-semibold',
            opensUp ? 'bottom-full' : 'top-full',
          )}
          onKeyDown={onKeyDown}
          role="menu"
        >
          {[
            { label: 'Edit', className: '', onChoose: onEdit },
            { label: 'Delete', className: 'text-(--red)', onChoose: onDelete },
          ].map(({ className, label, onChoose }, index) => (
            <button
              autoFocus={index === 0}
              className={cn(
                'block min-h-11 w-full px-3 text-left hover:bg-(--gridlo) focus-visible:-outline-offset-2',
                className,
              )}
              key={label}
              onClick={() => {
                close()
                onChoose()
              }}
              role="menuitem"
              tabIndex={-1}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
