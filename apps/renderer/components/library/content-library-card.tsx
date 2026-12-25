'use client'

import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import {
  getEstimatedReadTimeLabel,
  getSentenceCountLabel,
  getSourceTypeLabel,
  type LibraryItemSummary,
} from '../../lib/content-library-filters'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'

interface ContentLibraryCardProps {
  active: boolean
  item: LibraryItemSummary
  onDelete: (item: LibraryItemSummary) => void
  onInspect: (contentItemId: string) => void
}

export function ContentLibraryCard({ active, item, onDelete, onInspect }: ContentLibraryCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!menuOpen) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  return (
    <article
      className={cn(
        'sheet relative flex flex-col px-5 py-5 tablet:px-6',
        menuOpen && 'z-40',
        active && 'outline-2 outline-(--ink)',
      )}
    >
      <p className="text-(--soft)">
        {getSourceTypeLabel(item.sourceType)} · <span lang="ko">{item.difficultyBadge}</span>
      </p>
      <h2 className="lesson-name mt-1">{item.title}</h2>
      <p className="mt-1 text-(--soft)">
        {getSentenceCountLabel(item.blockCount)}, {getEstimatedReadTimeLabel(item.blockCount)}
      </p>

      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <Button aria-label={`Open ${item.title}`} onClick={() => onInspect(item.id)}>
          Open
        </Button>
        <div className="relative" ref={menuRef}>
          <Button
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label={`More options for ${item.title}`}
            onClick={() => setMenuOpen((value) => !value)}
            ref={menuButtonRef}
            variant="plain"
          >
            <Ellipsis aria-hidden="true" className="size-[22px]" />
          </Button>

          {menuOpen ? (
            <div
              aria-label={`Options for ${item.title}`}
              className="absolute right-0 top-full z-50 min-w-36 border border-(--line) bg-(--paper) p-1 shadow-[0_12px_30px_var(--shade)]"
              role="menu"
            >
              <button
                autoFocus
                className="min-h-11 w-full px-3 text-left font-semibold text-(--red) hover:bg-(--gridlo)"
                onClick={() => {
                  setMenuOpen(false)
                  onDelete(item)
                }}
                role="menuitem"
                type="button"
              >
                Delete
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  )
}
