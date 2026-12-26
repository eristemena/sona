'use client'

import { Plus, Search, X } from 'lucide-react'
import { useRef, useState } from 'react'

import type { LibraryFilter } from '@sona/domain/contracts/content-library'

import {
  CONTENT_LIBRARY_FILTER_OPTIONS,
  CONTENT_LIBRARY_SORT_OPTIONS,
  type LibrarySortOption,
} from '../../lib/content-library-filters'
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
  onSearchChange: (value: string) => void
  onSortChange: (sort: LibrarySortOption) => void
}

/** The top of the sheet: one line on a computer, two on a tablet. On a phone, search and sort are behind a button. */
export function ContentLibraryToolbar({
  activeFilter,
  activeSort,
  onOpenAddContent,
  resultCount,
  search,
  totalCount,
  onFilterChange,
  onSearchChange,
  onSortChange,
}: ContentLibraryToolbarProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const lessons = totalCount === 1 ? 'lesson' : 'lessons'

  function openSearch() {
    setIsSearchOpen(!isSearchOpen)
    if (!isSearchOpen) {
      requestAnimationFrame(() => searchRef.current?.focus())
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1.5 tablet:gap-x-7 tablet:gap-y-3 tablet:pb-3 desktop:flex-nowrap desktop:pb-5 min-[1440px]:gap-x-8">
      <h1
        aria-live="polite"
        className="mr-auto whitespace-nowrap font-ko text-[28px] font-bold leading-[1.25] tablet:text-[32px] desktop:mr-0"
      >
        {totalCount === null
          ? 'Lessons'
          : resultCount === totalCount
            ? `${totalCount} ${lessons}`
            : `${resultCount} of ${totalCount} ${lessons}`}
      </h1>

      <Button
        aria-expanded={isSearchOpen}
        aria-label="Search and sort"
        className="tablet:hidden"
        onClick={openSearch}
        variant="plain"
      >
        <Search aria-hidden="true" className="size-[23px]" />
      </Button>
      <Button
        className="min-h-[46px] px-[18px] text-[16px] max-tablet:size-11 max-tablet:min-h-0 max-tablet:px-0 desktop:order-last"
        onClick={onOpenAddContent}
        variant="primary"
      >
        <Plus aria-hidden="true" className="size-[18px] max-tablet:size-[22px]" />
        <span className="max-tablet:sr-only">Add a lesson</span>
      </Button>

      <div
        aria-label="Kind of lesson"
        className="-ml-1.5 flex shrink-0 max-tablet:order-last max-tablet:shrink max-tablet:w-full max-desktop:mr-auto tablet:gap-x-2.5"
        role="group"
      >
        {CONTENT_LIBRARY_FILTER_OPTIONS.map((option) => {
          const isActive = option.id === activeFilter

          return (
            <button
              aria-pressed={isActive}
              className={cn(
                'min-h-11 min-w-11 whitespace-nowrap px-1.5 max-tablet:px-2',
                // The first word stands above the names of the lessons. Its button stays wide enough for a finger.
                'max-desktop:first:text-left max-tablet:first:pl-1.5',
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
          'flex min-w-0 items-center gap-x-5 max-tablet:w-full desktop:ml-auto desktop:flex-1 desktop:justify-end',
          !isSearchOpen && !search && 'max-tablet:hidden',
        )}
      >
        <span className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 border-b-[1.5px] border-(--ink) text-(--soft) tablet:w-[160px] desktop:max-w-[210px]">
          <Search aria-hidden="true" className="size-[18px] shrink-0" />
          <input
            aria-label="Search library"
            className="min-h-11 w-full min-w-0 bg-transparent text-(--ink) outline-none"
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search"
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
