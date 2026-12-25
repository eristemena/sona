'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'

import type {
  LibraryFilter,
  LibraryLesson,
  SaveContentResult,
  UpdateContentResult,
} from '@sona/domain/contracts/content-library'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { applyContentLibraryQuery, type LibrarySortOption } from './content-library-filters'
import { placesSaved } from './use-reading-session'
import { explainError, NOT_READY_MESSAGE } from './web-api'

type ContentApi = WindowSona['content']

const getContentApi = (): ContentApi | null =>
  (typeof window === 'undefined' ? null : window.sona?.content) ?? null

export function useContentLibrary() {
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [sort, setSort] = useState<LibrarySortOption>('last-read')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  /** `null` until they are loaded once. After a failed reload the known ones stay. */
  const [lessons, setLessons] = useState<LibraryLesson[] | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadCount, setLoadCount] = useState(0)

  useEffect(() => {
    let active = true

    async function load() {
      const contentApi = getContentApi()
      if (!contentApi) {
        throw new Error(NOT_READY_MESSAGE)
      }

      // A lesson that was open until now saves its last place when it closes.
      await placesSaved()
      return active ? contentApi.listLibraryItems() : []
    }

    load()
      .then(
        (loaded) => {
          if (active) {
            setLessons(loaded)
            setErrorMessage(null)
          }
        },
        (error: unknown) => {
          if (active) {
            setErrorMessage(
              getContentApi() ? explainError(error, 'The lessons could not be loaded.') : NOT_READY_MESSAGE,
            )
          }
        },
      )
      .finally(() => active && setIsLoading(false))

    return () => {
      active = false
    }
  }, [loadCount])

  /** Loads the list again. What is on the page stays until then. */
  const refresh = useCallback(() => setLoadCount((count) => count + 1), [])
  /** The same, but the list on the page is old and goes away at once. */
  const reload = useCallback(() => {
    setIsLoading(true)
    refresh()
  }, [refresh])

  const shownLessons = useMemo(
    () => applyContentLibraryQuery({ items: lessons ?? [], filter, search: deferredSearch, sort }),
    [lessons, deferredSearch, filter, sort],
  )

  /** Returns the reason when the lesson stays. */
  async function deleteLesson(id: string): Promise<string | null> {
    const contentApi = getContentApi()
    if (!contentApi) {
      return NOT_READY_MESSAGE
    }

    try {
      await contentApi.deleteContent(id)
    } catch (error) {
      // It can be gone already.
      refresh()
      return explainError(error, 'The lesson was not deleted.')
    }

    setLessons((current) => current?.filter((lesson) => lesson.id !== id) ?? null)
    refresh()
    return null
  }

  /** A new lesson, or a changed one. The form that asked shows the reason of a failure. */
  async function save<Result extends SaveContentResult | UpdateContentResult>(
    send: (contentApi: ContentApi) => Promise<Result>,
    fallback: string,
  ) {
    const failure = (message: string) => ({ ok: false as const, reason: 'invalid-input' as const, message })
    const contentApi = getContentApi()
    if (!contentApi) {
      return failure(NOT_READY_MESSAGE)
    }

    try {
      const result = await send(contentApi)
      if (result.ok) {
        const { item } = result
        setLessons((current) => {
          const place = current?.find(({ id }) => id === item.id)?.place ?? null
          return current && [{ ...item, place }, ...current.filter(({ id }) => id !== item.id)]
        })
      }
      return result
    } catch (error) {
      return failure(explainError(error, fallback))
    }
  }

  return {
    deleteLesson,
    errorMessage,
    filter,
    isLoading,
    lessons,
    refresh,
    reload,
    save,
    search,
    setFilter,
    setSearch,
    setSort,
    shownLessons,
    sort,
  }
}

export type SaveLesson = ReturnType<typeof useContentLibrary>['save']
