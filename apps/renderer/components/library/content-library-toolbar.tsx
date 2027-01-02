'use client'

import { Plus, Search, X } from 'lucide-react'
import { useRef, useState } from 'react'

import type { LibraryFilter } from '@sona/domain/contracts/content-library'

import {
  CONTENT_LIBRARY_FILTER_OPTIONS,
  CONTENT_LIBRARY_SORT_OPTIONS,
  getLessonCountText,
  type LibrarySortOption,
} from '../../lib/content-library-filters'
import { useIsPhone } from '../../lib/use-is-phone'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'

interface ContentLibraryToolbarProps {
  activeFilter: LibraryFilter
  activeSort: LibrarySortOption
  onOpenAddContent: () => void
  resultCount: number
  search: string
  /** `null` when the lessons are not loaded. */
  totalCount: number | null
  onFilterChange: (filter: LibraryFilter) => void
  /** Enter, or the search key of a phone. */
  onSearch: (value: string) => void
  onSearchChange: (value: string) => void
  onSortChange: (sort: LibrarySortOption) => void
}

/** The keyboard takes half of a phone, so the field goes to the top. The menu is away then, see globals.css. */
function startTyping(field: HTMLElement) {
  const page = field.closest('main')!
  requestAnimationFrame(() => {
    page.scrollBy?.({ top: field.getBoundingClientRect().top - page.getBoundingClientRect().top - FIELD_TOP })
  })
  // A scroll by hand closes the keyboard. The one above does not.
  const stop = () => field.blur()
  page.addEventListener('touchmove', stop, { passive: true })
  field.addEventListener('blur', () => page.removeEventListener('touchmove', stop), { once: true })
}
/** The space between the rows, so nothing of the row above is in view. */
const FIELD_TOP = 4

/** The top of the sheet: one line from 1300 px, two from 768 px and three from 641 px. On a phone, search and sort are behind a button. */
export function ContentLibraryToolbar({
  activeFilter,
  activeSort,
  onOpenAddContent,
  resultCount,
  search,
  totalCount,
  onFilterChange,
  onSearch,
  onSearchChange,
  onSortChange,
}: ContentLibraryToolbarProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const isPhone = useIsPhone()
  const searchRef = useRef<HTMLInputElement | null>(null)

  function openSearch() {
    setIsSearchOpen(!isSearchOpen)
    if (!isSearchOpen) {
      requestAnimationFrame(() => searchRef.current?.focus())
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1.5 max-[351px]:gap-x-0 tablet:gap-x-7 tablet:gap-y-3 tablet:pb-3 min-[1300px]:flex-nowrap min-[1300px]:pb-5 min-[1440px]:gap-x-8">
      {/* On a tablet it is so wide that only "Add a lesson" fits beside it. The filters start a new line. */}
      <h1 className="mr-auto whitespace-nowrap font-ko text-[28px] font-bold leading-[1.25] tablet:text-[32px] tablet:max-[1300px]:basis-[calc(100%-220px)] min-[1300px]:mr-0">
        {totalCount === null ? 'Lessons' : getLessonCountText(resultCount, totalCount)}
      </h1>

      <Button
        aria-expanded={isSearchOpen}
        aria-label="Search and sort"
        className="max-[351px]:-ml-2 tablet:hidden"
        onClick={openSearch}
        variant="plain"
      >
        <Search aria-hidden="true" className="size-[23px]" />
      </Button>
      <Button
        className="min-h-[46px] px-[18px] text-[16px] max-tablet:size-11 max-tablet:min-h-0 max-tablet:px-0 min-[1300px]:order-last"
        onClick={onOpenAddContent}
        variant="primary"
      >
        <Plus aria-hidden="true" className="size-[18px] max-tablet:size-[22px]" />
        <span className="max-tablet:sr-only">Add a lesson</span>
      </Button>

      <div
        aria-label="Kind of lesson"
        // The buttons have no gap between them, and the outer ones reach to the edge of a phone.
        className="flex max-tablet:order-last max-tablet:-mx-5 max-tablet:w-[calc(100%+40px)] max-tablet:max-[351px]:text-[14px] tablet:-ml-5 tablet:mr-auto tablet:max-[768px]:w-full tablet:shrink-0 min-[1300px]:mr-0"
        role="group"
      >
        {CONTENT_LIBRARY_FILTER_OPTIONS.map((option) => {
          const isActive = option.id === activeFilter

          return (
            <button
              aria-pressed={isActive}
              className={cn(
                'min-h-11 whitespace-nowrap tablet:px-1.5 desktop:px-[11px]',
                // The first word stands above the names of the lessons, and its button is wide enough for a finger.
                'first:pl-5 tablet:first:pl-5',
                // On a phone all spaces between the words are equal. A button has half of the space on each side.
                'max-tablet:flex-[2_0_auto] max-tablet:first:flex-[1_0_auto] max-tablet:first:text-left max-tablet:last:flex-[1_0_auto] max-tablet:last:pr-5 max-tablet:last:text-right',
                isActive ? 'font-semibold text-(--ink)' : 'font-medium text-(--soft) hover:text-(--ink)',
              )}
              key={option.id}
              onClick={() => onFilterChange(option.id)}
              type="button"
            >
              <span className={cn(isActive && 'shadow-[0_3px_0_var(--red)]')}>{option.label}</span>
            </button>
          )
        })}
      </div>

      <div
        className={cn(
          'flex min-w-0 items-center gap-x-5 max-[768px]:w-full min-[1300px]:ml-auto min-[1300px]:flex-1 min-[1300px]:justify-end',
          !isSearchOpen && !search && 'max-tablet:hidden',
        )}
      >
        <span className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 border-b-[1.5px] border-(--ink) text-(--soft) min-[768px]:w-[140px] desktop:w-[210px] min-[1300px]:max-w-[210px]">
          <Search aria-hidden="true" className="size-[18px] shrink-0" />
          <input
            aria-label="Search library"
            className="min-h-11 w-full min-w-0 bg-transparent text-(--ink) outline-none"
            data-search
            enterKeyHint="search"
            onChange={(event) => onSearchChange(event.target.value)}
            onFocus={(event) => isPhone && startTyping(event.currentTarget)}
            onKeyDown={(event) => {
              // While a Korean syllable is open, the browser can hide the name of the key.
              if (event.key === 'Enter' || event.code === 'Enter') {
                onSearch(event.currentTarget.value)
                if (isPhone) {
                  event.currentTarget.blur()
                }
              } else if (event.key === 'Escape' && search) {
                event.preventDefault()
                onSearchChange('')
              }
            }}
            placeholder="Lesson or word"
            ref={searchRef}
            type="text"
            value={search}
          />
          {search ? (
            <button
              aria-label="Clear search"
              className="-mr-2 grid size-11 shrink-0 place-items-center"
              onClick={() => {
                onSearchChange('')
                searchRef.current?.focus()
              }}
              type="button"
            >
              <X aria-hidden="true" className="size-[18px]" />
            </button>
          ) : null}
        </span>

        <select
          aria-label="Sort library"
          className="min-h-11 shrink-0 bg-transparent [field-sizing:content]"
          onChange={(event) => onSortChange(event.target.value as LibrarySortOption)}
          value={activeSort}
        >
          {CONTENT_LIBRARY_SORT_OPTIONS.map((option) => (
            <option className="bg-(--paper)" key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
