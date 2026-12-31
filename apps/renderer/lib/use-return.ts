import { useEffect, useRef } from 'react'

import { currentAddress, TODAY, type Page } from './address'
import { hasUnsavedText } from './unsaved-text'
import { isSavingPlace, placesSaved } from './use-reading-session'
import { hasNewVersion, loadNewVersion } from './version'
import { errorStatus } from './web-api'

/** A short look at another app changes nothing. */
const LONG_MS = 5 * 60 * 1000
/** The Wi-Fi of a phone needs a moment after it wakes up. */
const RETRY_MS = 3000
/** An old connection can be dead without saying so. */
const PATIENCE_MS = 5000

type Refresh = (isNewDay: boolean) => void
const refreshers = new Set<{ current: Refresh }>()

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Loads the numbers of a page again when Sona comes back after a long time, or on another day. */
export function useFreshNumbers(refresh: Refresh) {
  const latest = useRef(refresh)
  useEffect(() => {
    latest.current = refresh
  })
  useEffect(() => {
    refreshers.add(latest)
    return () => void refreshers.delete(latest)
  }, [])
}

/** Asks them now, on the page that is open. What is on it stays until the answer is there. */
export const refreshNumbers = () => refreshers.forEach((refresh) => refresh.current(false))

/** One small question. Its answer also says the version, and if the login still works. */
async function askServer(): Promise<'answer' | 'login ended' | 'nothing'> {
  try {
    await Promise.race([
      window.sona.settings.getThemePreference(),
      pause(PATIENCE_MS).then(() => Promise.reject(new Error('No answer.'))),
    ])
    return 'answer'
  } catch (error) {
    return errorStatus(error) === 401 ? 'login ended' : 'nothing'
  }
}

/** Sona was hidden, because another app was open or the phone was locked, and now it is visible again. */
export function useReturn() {
  useEffect(() => {
    let hiddenAt: number | null = null
    // They stay until the numbers are really asked again, also when Sona is hidden before that.
    let wasLong = false
    let isNewDay = false
    let returns = 0

    const leave = () => {
      hiddenAt ??= Date.now()
    }

    const arrive = async () => {
      // A phone tells the same return in more than one way.
      if (hiddenAt === null || document.visibilityState === 'hidden') {
        return
      }

      const now = Date.now()
      isNewDay ||= new Date(hiddenAt).toDateString() !== new Date(now).toDateString()
      wasLong ||= isNewDay || now - hiddenAt >= LONG_MS
      hiddenAt = null
      const thisReturn = ++returns

      let answer = await askServer()
      if (answer === 'nothing') {
        await pause(RETRY_MS)
        if (thisReturn !== returns || hiddenAt !== null) {
          return
        }
        answer = await askServer()
      }
      if (answer === 'login ended' || thisReturn !== returns || hiddenAt !== null) {
        return
      }

      if (currentAddress() === TODAY && !hasUnsavedText() && loadNewVersion()) {
        return
      }
      if (wasLong) {
        const wasNewDay = isNewDay
        wasLong = isNewDay = false
        refreshers.forEach((refresh) => refresh.current(wasNewDay))
      }
    }

    const onVisibilityChange = () => (document.visibilityState === 'hidden' ? leave() : void arrive())
    const onPageShow = () => void arrive()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', leave)
    // "Back" can also show the old page from the memory of the browser.
    window.addEventListener('pageshow', onPageShow)
    return () => {
      returns += 1
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [])
}

/** The next page is a good moment for a new version. The page before is closed, with everything on it. */
export function useNewVersion(page: Page | null) {
  const pageId = page && ('key' in page ? `${page.name} ${page.key}` : page.name)
  const lastId = useRef(pageId)

  useEffect(() => {
    const isFirst = lastId.current === null
    if (pageId === lastId.current) {
      return
    }
    lastId.current = pageId
    // While the place in a lesson is being saved, a round could start.
    if (isFirst || !hasNewVersion() || (['review', 'listen', 'build'].includes(page!.name) && isSavingPlace())) {
      return
    }

    let isOpen = true
    void placesSaved().then(() => {
      if (isOpen && !hasUnsavedText()) {
        loadNewVersion()
      }
    })
    return () => {
      isOpen = false
    }
  }, [page?.name, pageId])
}
