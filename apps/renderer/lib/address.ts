import { useMemo, useSyncExternalStore } from 'react'

import type { LibraryFilter } from '@sona/domain/contracts/content-library'

import { hasTextToLose } from './unsaved-text'

/** The six ways to add a lesson. */
export type Way = 'sentences' | 'cards' | 'text' | 'song' | 'web' | 'file'

export type Page =
  | { name: 'today' }
  | { name: 'library'; filter: LibraryFilter }
  /** On a phone, the ways come first. Then `way` is `null`. */
  | { name: 'add'; way: Way | null }
  | { name: 'lesson'; key: string }
  | { name: 'edit'; key: string }
  | { name: 'review' }
  | { name: 'listen' }
  | { name: 'build' }
  | { name: 'settings' }
  | { name: 'unknown' }

// The server knows these addresses too, in apps/server/src/pages.ts.
const WAYS: Record<Way, string> = {
  sentences: 'practice',
  cards: 'cards',
  text: 'text',
  song: 'song',
  web: 'web-page',
  file: 'subtitles',
}
const FILTERS: Record<Exclude<LibraryFilter, 'all'>, string> = {
  article: 'articles',
  srt: 'subtitles',
  generated: 'generated',
  song: 'songs',
}

const keyOf = <Key extends string>(names: Record<Key, string>, name: string | null) =>
  (Object.keys(names) as Key[]).find((key) => names[key] === name)

export const TODAY = '/'
export const REVIEW = '/review'
export const LISTEN = '/listen'
export const BUILD = '/build'
export const libraryAddress = (filter: LibraryFilter = 'all') =>
  filter === 'all' ? '/library' : `/library?show=${FILTERS[filter]}`
export const addAddress = (way: Way | null = null) => `/library/add${way ? `/${WAYS[way]}` : ''}`

/** The id of a lesson ends with the moment that it was added. That is enough, and it is short. */
export const lessonKey = (id: string) => /:(\d+)$/.exec(id)?.[1] ?? encodeURIComponent(id)

export function readPage(address: string): Page {
  const { pathname, searchParams } = new URL(address, 'http://sona')
  const [first = '', second, third, ...rest] = pathname.replace(/\/$/, '').split('/').slice(1)
  const unknown: Page = { name: 'unknown' }

  if (rest.length > 0) {
    return unknown
  }
  if (first === 'library') {
    const way = keyOf(WAYS, third ?? null)
    return second === undefined
      ? { name: 'library', filter: keyOf(FILTERS, searchParams.get('show')) ?? 'all' }
      : second === 'add' && (third === undefined || way)
        ? { name: 'add', way: way ?? null }
        : unknown
  }
  if (first === 'lessons' && second) {
    return third === undefined
      ? { name: 'lesson', key: second }
      : third === 'edit'
        ? { name: 'edit', key: second }
        : unknown
  }
  if (second !== undefined) {
    return unknown
  }
  return first === '' || first === 'index.html'
    ? { name: 'today' }
    : first === 'review' || first === 'listen' || first === 'build' || first === 'settings'
      ? { name: first }
      : unknown
}

let address = TODAY
/** Counts the steps in the history of this tab, also after a refresh. */
let step = 0
/** The address one step back. Not known for a page that was opened by its address, also after a login. */
let before: string | null = null
/** This step is only the open form of the page, with the same address. */
let isForm = false
let isGoingBack = false
/** Out of a round, there can be two steps back. */
let leavingFor: string | null = null
/** So many steps away, after Back or Forward in the browser with text that is not saved. */
let askedSteps: number | null = null
let mayLoseText = false
const listeners = new Set<() => void>()

const readAddress = () => window.location.pathname + window.location.search
const changed = () => listeners.forEach((listener) => listener())

/** What Next.js keeps in the history stays there. Next.js leaves an entry with its own mark alone. */
const entry = () => ({
  ...(window.history.state as object | null),
  sonaStep: step,
  sonaBefore: before,
  sonaForm: isForm,
})
type Entry = { sonaStep?: number; sonaBefore?: string | null; sonaForm?: boolean } | null

function arrive(event: PopStateEvent) {
  // Next.js knows only one page and would load it again.
  event.stopImmediatePropagation()

  isGoingBack = false
  const state = event.state as Entry
  const nextStep = state?.sonaStep ?? step + 1
  const next = readAddress()
  if (nextStep === step) {
    // The way back after the question.
    return
  }

  const [from, to] = [readPage(address), readPage(next)]
  const isSameForm = !isForm && from.name === to.name && ('key' in from ? from.key : null) === ('key' in to ? to.key : null)
  if (!mayLoseText && !isSameForm && hasTextToLose()) {
    askedSteps = nextStep - step
    window.history.go(-askedSteps)
  } else {
    askedSteps = null
    mayLoseText = false
    address = next
    step = nextStep
    before = state?.sonaBefore ?? null
    isForm = state?.sonaForm ?? false
    window.history.replaceState(entry(), '')

    const goal = leavingFor
    leavingFor = null
    if (goal !== null && goal !== address) {
      // That was only the way out of the form.
      leaveFor(goal)
      return
    }
  }
  changed()
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  address = readAddress()
  const state = window.history.state as Entry
  step = state?.sonaStep ?? 0
  before = state?.sonaBefore ?? null
  isForm = state?.sonaForm ?? false
  window.history.replaceState(entry(), '')
  // Before the listener of Next.js.
  window.addEventListener('popstate', arrive, true)
}

/** Opens a page. With `replace`, Back in the browser does not come here again. */
export function go(next: string, { replace = false } = {}) {
  if (next === address) {
    return
  }

  isForm = false
  if (!replace) {
    before = address
  }
  address = next
  if (replace) {
    window.history.replaceState(entry(), '', next)
  } else {
    step += 1
    window.history.pushState(entry(), '', next)
  }
  changed()
}

/** One step back in the history. A page that was opened by its address has none, and then `instead` opens. */
export function goBack(instead: string, { losesText = false } = {}) {
  if (step > 0) {
    stepBack(losesText)
  } else {
    go(instead, { replace: true })
  }
}

/** Once, also after two quick taps. The browser answers later. */
function stepBack(losesText: boolean) {
  if (!isGoingBack) {
    isGoingBack = true
    mayLoseText = losesText
    window.history.back()
  }
}

/**
 * Leaves a page that is over, such as a round. Back in the browser does not come here again, and a page is never there
 * twice in a row. Text that is not saved is lost: the page asked already.
 */
export function leaveFor(next: string) {
  if (isForm || before === next) {
    leavingFor = next
    stepBack(true)
  } else {
    go(next, { replace: true })
  }
}

/** The form of a page is a step of its own, so Back in the browser closes only the form. */
export function openFormStep() {
  before = address
  isForm = true
  step += 1
  window.history.pushState(entry(), '', address)
  changed()
}

/** The text in it is lost: the page asked already, or it is saved. */
export function closeFormStep() {
  if (isForm) {
    stepBack(true)
  }
}

export const useIsFormStep = () => useSyncExternalStore(subscribe, () => isForm, () => false)

/** The full ids of the lessons that were opened here, so nothing has to wait for the list. */
const lessonIds = new Map<string, string>()
export const knownLessonId = (key: string) => lessonIds.get(key)

export const lessonAddress = (id: string) => `/lessons/${lessonKey(id)}`

export function openLesson(id: string, options?: { replace?: boolean }) {
  lessonIds.set(lessonKey(id), id)
  go(lessonAddress(id), options)
}

export const editLesson = (id: string) => go(`${lessonAddress(id)}/edit`)

export const currentAddress = () => address

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** `null` while the page is built, because the address is not known then. */
export function usePage(): Page | null {
  const now = useSyncExternalStore<string | null>(subscribe, currentAddress, () => null)
  return useMemo(() => (now === null ? null : readPage(now)), [now])
}

/** Back or Forward waits for an answer, because a text is not saved. */
export function useLeaveQuestion() {
  return {
    isAsking: useSyncExternalStore(subscribe, () => askedSteps !== null, () => false),
    stay() {
      askedSteps = null
      changed()
    },
    leave() {
      const steps = askedSteps ?? 0
      askedSteps = null
      mayLoseText = true
      changed()
      window.history.go(steps)
    },
  }
}
