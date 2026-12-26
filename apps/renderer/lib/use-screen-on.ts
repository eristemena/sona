import { useEffect, useState } from 'react'

/** Repeat never ends by itself. After this time without a touch, the screen may go off. */
const UNTOUCHED_MS = 10 * 60 * 1000

/**
 * Keeps the screen on while `isWanted`. A device can refuse it, for example with a low battery. Then nothing happens.
 * `isEndless`: only as long as somebody is there.
 */
export function useScreenOn(isWanted: boolean, isEndless: boolean) {
  const [isHidden, setIsHidden] = useState(false)
  const [isUntouched, setIsUntouched] = useState(false)

  // A hidden page loses it, so it asks again when it is visible.
  useEffect(() => {
    const read = () => setIsHidden(document.visibilityState === 'hidden')
    read()
    document.addEventListener('visibilitychange', read)
    return () => document.removeEventListener('visibilitychange', read)
  }, [])

  useEffect(() => {
    if (!isWanted || !isEndless) {
      return
    }

    let timer = 0
    const onTouch = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIsUntouched(true), UNTOUCHED_MS)
      setIsUntouched(false)
    }
    onTouch()
    window.addEventListener('pointerdown', onTouch, true)
    window.addEventListener('keydown', onTouch, true)
    return () => {
      window.clearTimeout(timer)
      setIsUntouched(false)
      window.removeEventListener('pointerdown', onTouch, true)
      window.removeEventListener('keydown', onTouch, true)
    }
  }, [isEndless, isWanted])

  const isOn = isWanted && !isHidden && !isUntouched
  useEffect(() => {
    // Older browsers do not have it, and also not a page without https.
    const wakeLock = (navigator as Partial<Navigator>).wakeLock
    if (!isOn || !wakeLock) {
      return
    }

    const giveBack = (lock: WakeLockSentinel | null) => void lock?.release().catch(() => undefined)
    let isOver = false
    let screenLock: WakeLockSentinel | null = null
    wakeLock.request('screen').then(
      (lock) => {
        screenLock = lock
        if (isOver) {
          giveBack(lock)
        }
      },
      () => undefined,
    )
    return () => {
      isOver = true
      giveBack(screenLock)
    }
  }, [isOn])
}
