import { useEffect, useSyncExternalStore } from 'react'

/** The open forms with text that is not saved yet. */
const forms = new Set<symbol>()
const listeners = new Set<() => void>()
let loginEnded = false

function setLoginEnded(ended: boolean) {
  if (loginEnded !== ended) {
    loginEnded = ended
    listeners.forEach((listener) => listener())
  }
}

/** The login page is outside the app, so everything on the screen is gone too. */
export function openLogin() {
  setLoginEnded(false)
  globalThis.window?.location?.replace('/login')
}

/** Every request reports here if the login still works. */
export function reportLogin(works: boolean) {
  if (!works && forms.size === 0) {
    openLogin()
  } else {
    setLoginEnded(!works)
  }
}

export const hasLoginEnded = () => loginEnded

export const hasUnsavedText = () => forms.size > 0

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/**
 * Keeps the page open while a form has text that is not saved, also when the login ends.
 * Returns true when the form must say so. Without such text, the login page opens.
 */
export function useUnsavedText(hasUnsavedText: boolean): boolean {
  useEffect(() => {
    if (!hasUnsavedText) {
      return
    }

    const form = Symbol()
    forms.add(form)
    return () => {
      forms.delete(form)
      if (loginEnded && forms.size === 0) {
        openLogin()
      }
    }
  }, [hasUnsavedText])

  const ended = useSyncExternalStore(subscribe, hasLoginEnded, () => false)
  return ended && hasUnsavedText
}
