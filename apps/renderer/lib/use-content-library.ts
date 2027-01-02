'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type {
  LibraryFilter,
  LibraryLesson,
  SaveContentResult,
  UpdateContentResult,
} from '@sona/domain/contracts/content-library'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { currentAddress } from './address'
import { applyContentLibraryQuery, fitsFilter } from './content-library-filters'
import { forgetLines } from './lesson-lines'
import { savedSort } from './use-list-note'
import { placesSaved } from './use-reading-session'
import { useWordSearch } from './use-word-search'
import { errorStatus, explainError, NOT_READY_MESSAGE } from './web-api'

type ContentApi = WindowSona['content']

const getContentApi = (): ContentApi | null =>
  (typeof window === 'undefined' ? null : window.sona?.content) ?? null

export const MOVE_FAILED_MESSAGE = 'The lesson was not moved. Try again.'
const GONE_MESSAGE = 'This lesson was already deleted.'

/** The last move into Songs or out of it. The page shows it until another move, another filter or another page. */
export interface LastMove {
  id: string
  /** The lesson has its new mark. */
  isDone: boolean
  /** The move did not work, or its "Undo". */
  hasFailed: boolean
  /** For a screen reader. */
  message: string
}

/** `isList`: the Library itself is open. */
export function useContentLibrary(filter: LibraryFilter, isList: boolean) {
  const [sort, setSort] = useState(savedSort)
  /** `null` until they are loaded once. After a failed reload the known ones stay. */
  const [lessons, setLessons] = useState<LibraryLesson[] | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadCount, setLoadCount] = useState(0)
  const [lastMove, setLastMove] = useState<LastMove | null>(null)
  const isMoving = useRef(false)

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

  const fitsTab = useCallback((lesson: LibraryLesson) => fitsFilter(lesson, filter), [filter])
  const search = useWordSearch({ fitsTab, isList, lessons })
  const keptId = lastMove?.isDone ? lastMove.id : null
  /** With the lesson that just left this filter. A line with "Undo" stands in its place. */
  const shownLessons = useMemo(
    () => applyContentLibraryQuery({ items: lessons ?? [], filter, found: search.names, sort, keptId }),
    [lessons, search.names, filter, keptId, sort],
  )
  /** The lines under the name of their lesson, in the order of the list. */
  const groups = useMemo(() => {
    const { found } = search
    return found
      ? applyContentLibraryQuery({ items: lessons ?? [], filter, found: found.lines, sort }).map((lesson) => ({
          lesson,
          lines: found.lines.get(lesson.id)!,
        }))
      : []
  }, [filter, lessons, search.found, sort])
  const nowCount = (lessons ?? []).filter(
    (lesson) => fitsTab(lesson) && (!search.found || search.found.names.has(lesson.id) || search.found.lines.has(lesson.id)),
  ).length
  /** While the lines are on their way, the title says the count from before. */
  const [resultCount, setResultCount] = useState(nowCount)
  if (!search.isLoading && resultCount !== nowCount) {
    setResultCount(nowCount)
  }
  const forgetMove = useCallback(() => setLastMove(null), [])

  /** Into Songs, or out of it. `undo` takes the last move back. */
  async function moveLesson({ id, title }: LibraryLesson, isSong: boolean, undo = false): Promise<'moved' | 'failed' | 'gone'> {
    const contentApi = getContentApi()
    if (!contentApi || isMoving.current) {
      return 'failed'
    }

    const address = currentAddress()
    /** The learner can be at another filter or on another page now. */
    const show = (move: LastMove | null) => currentAddress() === address && setLastMove(move)
    // An old "Try again" goes away, so a screen reader hears the next one too.
    setLastMove((move) => (move?.hasFailed ? (move.isDone ? { ...move, hasFailed: false, message: '' } : null) : move))
    isMoving.current = true
    try {
      await contentApi.setSong({ contentItemId: id, isSong })
    } catch (error) {
      if (errorStatus(error) === 409) {
        // Nothing else is refused here. If it is still there, the list brings it back.
        setLessons((current) => current?.filter((lesson) => lesson.id !== id) ?? null)
        show({ id, isDone: false, hasFailed: false, message: GONE_MESSAGE })
        refresh()
        return 'gone'
      }
      show({ id, isDone: undo, hasFailed: true, message: MOVE_FAILED_MESSAGE })
      return 'failed'
    } finally {
      isMoving.current = false
    }

    setLessons((current) => current?.map((lesson) => (lesson.id === id ? { ...lesson, isSong } : lesson)) ?? null)
    show(
      undo
        ? null
        : { id, isDone: true, hasFailed: false, message: `“${title}” ${isSong ? 'is in Songs now.' : 'is not in Songs any more.'}` },
    )
    return 'moved'
  }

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

    forgetLines()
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
        forgetLines()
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
    forgetMove,
    isLoading,
    lastMove,
    lessons,
    moveLesson,
    refresh,
    reload,
    save,
    search,
    setSort,
    groups,
    /** How many lessons fit the tab and the search, by name or by a line. */
    resultCount,
    shownLessons,
    sort,
  }
}

export type SaveLesson = ReturnType<typeof useContentLibrary>['save']
