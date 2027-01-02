'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  canBecome,
  findMarks,
  LineIndex,
  readSearch,
  searchLines,
  withoutOpenSyllable,
  type FoundLine,
  type FoundMark,
} from '@sona/domain/content/word-search'
import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import { useVisit } from './address'
import { loadLines, useLessonLines } from './lesson-lines'
import { savedSearch } from './use-list-note'

/** So long after the last key. 길 does not flash up on the way to 기린. */
const LINES_AFTER_MS = 500
const NOTHING_AFTER_MS = 1000

const NO_LINES = new LineIndex([], [])

export interface Found {
  /** The lessons that fit by name or source, with the places to mark in the name. */
  names: Map<string, FoundMark[]>
  /** The lines of each lesson. */
  lines: Map<string, FoundLine[]>
  /** What Sona looked for: one word, or two. */
  words: string[]
}

const textsOf = ({ provenanceDetail, provenanceLabel, title }: LibraryLesson) => [title, provenanceLabel, provenanceDetail]

/** A name or a source fits with these letters anywhere, and a name also with the word in another form. */
export function findInLibrary(text: string, lessons: LibraryLesson[], index: LineIndex): Found {
  const search = readSearch(text, index)
  const letters = text.toLocaleLowerCase()
  const names: Found['names'] = new Map()
  for (const lesson of lessons) {
    const marks = search ? findMarks(lesson.title, search, index) : []
    const start = lesson.title.toLocaleLowerCase().indexOf(letters)
    if (marks.length > 0 || start !== -1) {
      names.set(lesson.id, marks.length > 0 ? marks : [{ start, end: start + letters.length }])
    } else if (textsOf(lesson).join(' ').normalize('NFC').toLocaleLowerCase().includes(letters)) {
      names.set(lesson.id, [])
    }
  }

  const known = new Set(lessons.map(({ id }) => id))
  const lines: Found['lines'] = new Map()
  for (const line of search ? searchLines(search, index) : []) {
    if (known.has(line.lessonId)) {
      lines.set(line.lessonId, [...(lines.get(line.lessonId) ?? []), line])
    }
  }
  return { names, lines, words: search?.names ?? [] }
}

/** The text to look for, without a syllable that is only half typed. */
export const readField = (typed: string) => withoutOpenSyllable(typed).trim()

interface Options {
  lessons: LibraryLesson[] | null
  /** The Library is open, and not one of its other pages. */
  isList: boolean
  fitsTab: (lesson: LibraryLesson) => boolean
}

/** The field of the Library. Names come at once, and lines when the learner stops typing. */
export function useWordSearch({ fitsTab, isList, lessons: loaded }: Options) {
  const [typed, setTyped] = useState(savedSearch)
  /** The texts that the page shows now. They can be older than the field. */
  const [shown, setShown] = useState(() => ({ names: readField(typed), lines: '' }))
  /** Its lines are on their way. */
  const [waiting, setWaiting] = useState(() => (readField(typed) ? { text: readField(typed), isEntered: true } : null))
  const keyAt = useRef(0)
  const all = useLessonLines()
  const visit = useVisit()
  const askedVisit = useRef<number | null>(null)

  const lessons = useMemo(() => loaded ?? [], [loaded])
  const index = all.index ?? NO_LINES
  const isReady = loaded !== null && (all.status === 'ready' || all.status === 'failed')
  const hasText = typed.trim() !== ''
  const text = readField(typed)

  // Each Library that opens asks once more, because another device can have a new lesson.
  useEffect(() => {
    if (isList && hasText && (askedVisit.current !== visit || all.status === 'none')) {
      askedVisit.current = visit
      loadLines({ again: true })
    }
  }, [all.status, hasText, isList, visit])

  // `all` is a new object after each change in its lines.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const find = useCallback((of: string) => findInLibrary(of, lessons, index), [all, lessons])
  const typedFound = useMemo(() => (text ? find(text) : null), [find, text])
  const hasNamesHere = typedFound !== null && lessons.some((lesson) => typedFound.names.has(lesson.id) && fitsTab(lesson))
  const hasResult = typedFound !== null && typedFound.names.size + typedFound.lines.size > 0

  if (!hasText && (shown.names || shown.lines || waiting)) {
    setShown({ names: '', lines: '' })
    setWaiting(null)
  } else if (hasNamesHere && shown.names !== text) {
    setShown({ ...shown, names: text })
  }

  const isEntered = waiting?.isEntered === true && waiting.text === text
  const showLines = useCallback((of: string) => {
    setShown({ names: of, lines: of })
    setWaiting(null)
  }, [])

  useEffect(() => {
    if (!text || (shown.lines === text && shown.names === text && !waiting)) {
      return
    }

    let after: number | null = LINES_AFTER_MS
    let next = () => showLines(text)
    if (!isReady) {
      if (waiting?.text === text) {
        return
      }
      next = () => setWaiting({ text, isEntered: false })
    } else if (isEntered) {
      after = 0
    } else if (!hasResult && all.status === 'ready') {
      after = canBecome(text, index, lessons.flatMap(textsOf)) ? null : NOTHING_AFTER_MS
    }

    if (after === null) {
      // The page stays as it was. Another key can still come.
      if (waiting) {
        setWaiting(null)
      }
      return
    }
    const left = after - (Date.now() - keyAt.current)
    if (left <= 0) {
      next()
      return
    }
    const timer = window.setTimeout(next, left)
    return () => window.clearTimeout(timer)
  }, [all, hasResult, index, isEntered, isReady, lessons, showLines, shown, text, typed, waiting])

  const isLoading = !isReady && (waiting !== null || shown.lines !== '')
  const namesText = isLoading ? (waiting?.text ?? shown.lines) : shown.names
  const names = useMemo(() => (namesText ? find(namesText).names : null), [find, namesText])
  const lines = useMemo(() => (shown.lines && !isLoading ? find(shown.lines) : null), [find, isLoading, shown.lines])

  return {
    /** What is in the field. */
    typed,
    type(value: string) {
      keyAt.current = Date.now()
      setTyped(value)
    },
    /** Enter, with the text as it stands in the field. A second Enter changes nothing. */
    enter(value: string) {
      const entered = readField(value)
      setTyped(value)
      if (entered && isReady) {
        showLines(entered)
      } else if (entered) {
        setWaiting({ text: entered, isEntered: true })
      }
    },
    /** Another Library in the history has its own search. Its results stand there at once. */
    restore(value: string) {
      const saved = readField(value)
      setTyped(value)
      setShown({ names: saved, lines: isReady ? saved : '' })
      setWaiting(saved && !isReady ? { text: saved, isEntered: true } : null)
    },
    /** Null: no search, so all lessons fit. */
    names,
    /** Null: no search yet, or the lines are on their way. */
    found: lines,
    /** The text that the lines and the count belong to. */
    shownText: shown.lines,
    isLoading,
    failure: all.status === 'failed' ? all.message : null,
    language: all.status === 'ready' ? all.language : ('en' as const),
    /** The rows of a search from before are there. */
    isDone: waiting === null && !isLoading,
  }
}

export type WordSearchState = ReturnType<typeof useWordSearch>
