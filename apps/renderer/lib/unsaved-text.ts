import { useEffect, useState, useSyncExternalStore } from 'react'

/** The open forms with text that is not saved yet, and if leaving them needs a question. */
const forms = new Map<symbol, boolean>()
const listeners = new Set<() => void>()
let loginEnded = false

function setLoginEnded(ended: boolean) {
  if (loginEnded !== ended) {
    loginEnded = ended
    listeners.forEach((listener) => listener())
  }
}

/** The login page is outside the app, so everything on the screen is gone too. After the login, `next` opens. */
export function openLogin(next = '/') {
  setLoginEnded(false)
  globalThis.window?.location?.replace(next === '/' ? '/login' : `/login?to=${encodeURIComponent(next)}`)
}

const thisPage = () => {
  const { pathname = '/', search = '' } = globalThis.window?.location ?? {}
  return pathname + search
}

/** Every request reports here if the login still works. */
export function reportLogin(works: boolean) {
  if (!works && forms.size === 0) {
    openLogin(thisPage())
  } else {
    setLoginEnded(!works)
  }
}

export const hasLoginEnded = () => loginEnded

export const hasUnsavedText = () => forms.size > 0
export const hasTextToLose = () => [...forms.values()].includes(true)

/** A refresh, or a closed tab. The browser asks, with its own words. */
function askBeforeUnload(event: BeforeUnloadEvent) {
  if (hasTextToLose()) {
    event.preventDefault()
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/**
 * Keeps the page open while a form has text that is not saved, also when the login ends.
 * Returns true when the form must say so. Without such text, the login page opens.
 * `isOnItsWay`: the server has the text already, so nothing is lost when the learner leaves.
 */
export function useUnsavedText(hasUnsavedText: boolean, isOnItsWay = false): boolean {
  const [form] = useState(() => Symbol())

  useEffect(() => {
    if (!hasUnsavedText) {
      return
    }

    forms.set(form, true)
    window.addEventListener('beforeunload', askBeforeUnload)
    return () => {
      forms.delete(form)
      if (forms.size === 0) {
        window.removeEventListener('beforeunload', askBeforeUnload)
      }
      if (loginEnded && forms.size === 0) {
        openLogin(thisPage())
      }
    }
  }, [form, hasUnsavedText])

  useEffect(() => {
    if (hasUnsavedText) {
      forms.set(form, !isOnItsWay)
    }
  }, [form, hasUnsavedText, isOnItsWay])

  const ended = useSyncExternalStore(subscribe, hasLoginEnded, () => false)
  return ended && hasUnsavedText
}
