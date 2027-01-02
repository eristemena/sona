import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

import { onNextPage, rememberedList, rememberList, useVisit } from './address'
import type { LibrarySortOption } from './content-library-filters'

/** Safari stops a page that changes its history more than 100 times in 30 seconds. */
const WRITE_AFTER_MS = 200

export const savedSearch = () => rememberedList()?.search ?? ''
export const savedOpen = () => rememberedList()?.open ?? []
export const savedRow = () => rememberedList()?.opened ?? null
export const savedSort = () => (rememberedList()?.sort ?? 'last-read') as LibrarySortOption

/**
 * The Library stands again where the learner left it, after Back, the arrow of a lesson or a refresh. The note about it
 * stays in the history of this tab.
 */
export function useListNote({
  areRowsThere,
  isList,
  open,
  search,
  sectionRef,
  sort,
}: {
  /** All rows of this search are on the page. */
  areRowsThere: boolean
  isList: boolean
  /** The lessons with all their found lines. */
  open: string[]
  search: string
  sectionRef: RefObject<HTMLElement | null>
  sort: LibrarySortOption
}) {
  const visit = useVisit()
  /** The found line that was clicked. */
  const row = useRef<string | null>(null)
  /** The place that waits for the rows. */
  const waitingTop = useRef<number | null>(null)
  const findPage = () => sectionRef.current?.closest('main') ?? null

  useLayoutEffect(() => {
    const page = findPage()
    if (isList && page) {
      waitingTop.current = rememberedList()?.top ?? 0
      row.current = savedRow()
      page.scrollTop = 0
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isList, visit])

  // Before the row of the last lesson gets the focus. So the list moves only when that row cannot be seen.
  useLayoutEffect(() => {
    const page = findPage()
    if (isList && areRowsThere && page && waitingTop.current !== null) {
      // The learner can be faster than the rows.
      if (page.scrollTop === 0) {
        page.scrollTop = waitingTop.current
      }
      waitingTop.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areRowsThere, isList, visit])

  useEffect(() => {
    const page = findPage()
    if (!isList || !page) {
      return
    }

    const save = () => rememberList({ search, sort, top: waitingTop.current ?? page.scrollTop, open, opened: row.current })
    let timer = window.setTimeout(save, WRITE_AFTER_MS)
    const saveSoon = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(save, WRITE_AFTER_MS)
    }
    const stop = onNextPage(save)
    page.addEventListener('scroll', saveSoon, { passive: true })
    window.addEventListener('pagehide', save)
    return () => {
      window.clearTimeout(timer)
      stop()
      page.removeEventListener('scroll', saveSoon)
      window.removeEventListener('pagehide', save)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isList, open, search, sort, visit])

  /** Just before a page opens from here. Null: not from a found line. */
  return useCallback((key: string | null) => void (row.current = key), [])
}
