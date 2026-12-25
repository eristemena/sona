'use client'

import { Plus, Search, X } from 'lucide-react'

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
  const lessons = totalCount === 1 ? 'lesson' : 'lessons'

  return (
    <section aria-label="Search and sort" className="sheet px-5 pb-4 pt-6 tablet:px-10 tablet:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 aria-live="polite" className="title">
          {totalCount === null
            ? 'Lessons'
            : resultCount === totalCount
              ? `${totalCount} ${lessons}`
              : `${resultCount} of ${totalCount} ${lessons}`}
        </h1>
        <Button onClick={onOpenAddContent} variant="primary">
          <Plus aria-hidden="true" className="size-[18px]" />
          Add a lesson
        </Button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-2">
        <div aria-label="Kind of lesson" className="-ml-3 flex w-full flex-wrap desktop:w-auto" role="group">
          {CONTENT_LIBRARY_FILTER_OPTIONS.map((option) => {
            const isActive = option.id === activeFilter

            return (
              <button
                aria-pressed={isActive}
                className={cn(
                  'min-h-11 min-w-11 px-2',
                  isActive ? 'font-semibold text-(--ink)' : 'text-(--soft) hover:text-(--ink)',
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

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-2 desktop:justify-end">
          <span className="flex min-h-11 min-w-40 flex-1 items-center gap-2.5 border-b-[1.5px] border-(--soft) text-(--soft) focus-within:border-(--ink) desktop:max-w-64">
            <Search aria-hidden="true" className="size-[18px] shrink-0" />
            <input
              aria-label="Search library"
              className="w-full min-w-0 min-h-11 bg-transparent text-(--ink) outline-none"
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search"
              type="text"
              value={search}
            />
            {search ? (
              <button
                aria-label="Clear search"
                className="-mr-3 grid size-11 shrink-0 place-items-center"
                onClick={() => onSearchChange('')}
                type="button"
              >
                <X aria-hidden="true" className="size-[18px]" />
              </button>
            ) : null}
          </span>

          <select
            aria-label="Sort library"
            className="min-h-11 bg-transparent"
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
    </section>
  )
}
