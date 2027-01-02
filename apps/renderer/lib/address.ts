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
  /** With a line, it is only a look there. The saved place stays. */
  | { name: 'lesson'; key: string; line: number | null }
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

/** The server knows this rule too. */
const readLine = (text: string | null) => (text && /^[1-9]\d{0,4}$/.test(text) ? Number(text) : null)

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
      ? { name: 'lesson', key: second, line: readLine(searchParams.get('line')) }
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

/** The pages that a lesson can go back to. Each of them passes its own place on to the next pages. */
const PLACES: Partial<Record<Page['name'], string>> = {
  today: 'Today',
  library: 'Library',
  listen: 'Listen and build',
  build: 'Build from meaning',
}
const placeName = (of: string) => PLACES[readPage(of).name]

/** How the learner left the list of the Library. It stays in the history of this tab, and goes nowhere else. */
export interface ListNote {
  search: string
  sort: string
  /** The place in the list, in px. */
  top: number
  /** The lessons with all their found lines. */
  open: string[]
  /** The found line that was opened from here. */
  opened: string | null
}

let address = TODAY
/** Counts the steps in the history of this tab, also after a refresh. */
let step = 0
/** The address one step back. Not known for a page that was opened by its address, also after a login. */
let before: string | null = null
/** This step is only the open form of the page, with the same address. */
let isForm = false
/** The last place before this page, and its step. */
let way: { address: string; step: number } | null = null
let list: ListNote | null = null
/** Counts the pages that were opened, also by Back. Another filter of the Library is not a new one. */
let visit = 0
/** The open page writes down what it has to remember. */
let saveNow: (() => void) | null = null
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
  // `at` is this step. A version of Sona from before these notes copies them to other steps, and there they are wrong.
  sonaWay: way && { ...way, at: step },
  sonaList: list && { ...list, at: step },
})
type Entry = {
  sonaStep?: number
  sonaBefore?: string | null
  sonaForm?: boolean
  sonaWay?: { address: string; step: number; at: number } | null
  /** A version from before the word search saved less in it. */
  sonaList?: (Omit<ListNote, 'open' | 'opened'> & Partial<ListNote> & { at: number }) | null
} | null

function readEntry(state: Entry, ownStep: number) {
  step = ownStep
  before = state?.sonaBefore ?? null
  isForm = state?.sonaForm ?? false
  const [savedWay, savedList] = [state?.sonaWay, state?.sonaList]
  way =
    savedWay?.at === step && savedWay.step < step
      ? { address: savedWay.address, step: savedWay.step }
      : before !== null && !isForm && placeName(before)
        ? { address: before, step: step - 1 }
        : null
  list =
    savedList?.at === step
      ? {
          search: savedList.search,
          sort: savedList.sort,
          top: savedList.top,
          open: savedList.open ?? [],
          opened: savedList.opened ?? null,
        }
      : null
  visit += 1
  window.history.replaceState(entry(), '')
}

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
    readEntry(state, nextStep)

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
  readEntry(state, state?.sonaStep ?? 0)
  // Before the listener of Next.js.
  window.addEventListener('popstate', arrive, true)
}

const isLibrary = (of: string) => readPage(of).name === 'library'

/** Opens a page. `note` is for a Library that opens with a search. With `replace`, Back in the browser does not come here again. */
export function go(next: string, { note = null, replace = false }: { note?: ListNote | null; replace?: boolean } = {}) {
  if (next === address) {
    return
  }

  saveNow?.()
  isForm = false
  if (!replace) {
    before = address
    way = placeName(address) ? { address, step } : way
  }
  if (!(replace && isLibrary(address) && isLibrary(next))) {
    list = note
    visit += 1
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
    stepBack({ losesText })
  } else {
    go(instead, { replace: true })
  }
}

/** Once, also after two quick taps. The browser answers later. */
function stepBack({ losesText = true, steps = 1 } = {}) {
  if (!isGoingBack) {
    isGoingBack = true
    mayLoseText = losesText
    window.history.go(-steps)
  }
}

/** Where the arrow of a page goes: the last place before it. Without one, it is the Library. */
export const wayBack = () => {
  const to = way?.address ?? libraryAddress()
  return { address: to, name: placeName(to)! }
}

/** Goes there, as far back as it is. So Back in the browser does not open this page again. Text that is not saved is lost. */
export function leavePage() {
  if (way) {
    stepBack({ steps: step - way.step })
  } else {
    go(libraryAddress(), { replace: true })
  }
}

/** The Library that the learner came from, or a new one in the place of this page. */
export const leaveForLibrary = () => (way && isLibrary(way.address) ? leavePage() : leaveFor(libraryAddress()))

/** The same lesson, also with another line. */
const isLessonAt = (of: string | null, key: string) => {
  const page = of === null ? null : readPage(of)
  return page?.name === 'lesson' && page.key === key
}

/** On a phone, the list of ways is the page before the form. */
const isAfterWays = () => before === addAddress() && address !== before && readPage(address).name === 'add'

/**
 * Leaves a page that is over, such as a round or a form. Back in the browser does not come here again, and a page is
 * never there twice in a row. Text that is not saved is lost: the page asked already.
 */
export function leaveFor(next: string) {
  const page = readPage(address)
  const isPartOfPageBefore = isForm || isAfterWays() || (page.name === 'edit' && isLessonAt(before, page.key))
  if (isPartOfPageBefore || before === next) {
    leavingFor = next
    stepBack()
  } else {
    go(next, { replace: true })
  }
}

/** From the end of a round. The round is over, and Today is always the page before the next one. */
export function leaveRound(next: string) {
  if (next !== TODAY && before !== TODAY) {
    go(TODAY, { replace: true })
    go(next)
  } else {
    leaveFor(next)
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
    stepBack()
  }
}

export const useIsFormStep = () => useSyncExternalStore(subscribe, () => isForm, () => false)

/** The full ids of the lessons that were opened here, so nothing has to wait for the list. */
const lessonIds = new Map<string, string>()
export const knownLessonId = (key: string) => lessonIds.get(key)

export const lessonAddress = (id: string, line: number | null = null) =>
  `/lessons/${lessonKey(id)}${line === null ? '' : `?line=${line}`}`

/** `open` is another way to leave the page of now. */
export function openLesson(id: string, open: (next: string) => void = go) {
  lessonIds.set(lessonKey(id), id)
  open(lessonAddress(id))
}

/** A look at one line. */
export function openLine(id: string, line: number) {
  lessonIds.set(lessonKey(id), id)
  go(lessonAddress(id, line))
}

/** Only the number in the address of this step. The lesson stays open as it is. */
export function setLine(line: number | null) {
  const page = readPage(address)
  const next = page.name === 'lesson' ? `/lessons/${page.key}${line === null ? '' : `?line=${line}`}` : address
  if (next !== address) {
    address = next
    window.history.replaceState(entry(), '', address)
    changed()
  }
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

/** The word and the address of the arrow, also after Back and Forward. */
export function useWayBack() {
  useSyncExternalStore(subscribe, () => wayBack().address, () => null)
  return { ...wayBack(), isAfterWays: isAfterWays() }
}

/** Another number for each page that was opened. */
export const useVisit = () => useSyncExternalStore(subscribe, () => visit, () => 0)

export const rememberedList = () => list

export function rememberList(note: ListNote) {
  if (isLibrary(address)) {
    list = note
    window.history.replaceState(entry(), '')
  }
}

/** A new Library that looks for this word in all lessons. The word is only in the note of the step. */
export function openLibraryWith(search: string) {
  go(libraryAddress(), { note: { search, sort: 'last-read', top: 0, open: [], opened: null } })
}

/** `save` is called before the learner opens the next page. */
export function onNextPage(save: () => void) {
  saveNow = save
  return () => {
    saveNow = null
  }
}

/** All lessons, without a search, from the top. Where that is open already, no step is added. */
export function openFreshLibrary(open: (next: string) => void) {
  if (address === libraryAddress()) {
    list = null
    visit += 1
    window.history.replaceState(entry(), '')
    changed()
  } else {
    open(libraryAddress())
  }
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
