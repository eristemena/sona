import { useSyncExternalStore } from 'react'

import { LineIndex, type KnownWord } from '@sona/domain/content/word-search'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import { errorStatus, explainError, NOT_READY_MESSAGE, SERVER_UNREACHABLE_MESSAGE } from './web-api'

/** All lines of all lessons, for the word search. They are only in this page, so a word never goes out. */
export type LessonLinesState =
  | { status: 'none' | 'loading'; index: null }
  | { status: 'failed'; index: null; message: string }
  /** A new object after each change in it. */
  | { status: 'ready'; index: LineIndex; /** Of the translations. */ language: MeaningLanguage }

const NONE: LessonLinesState = { status: 'none', index: null }
let state: LessonLinesState = NONE
/** The request that counts. An older answer is thrown away. */
let request = 0
let isAsking = false
/** What came while the lines were on their way. The answer can be from before. */
let late: Array<() => void> = []
const listeners = new Set<() => void>()

function show(next: LessonLinesState) {
  state = next
  listeners.forEach((listener) => listener())
}

/** Asks only when nothing is there. With `again` the old lines stay until the new ones come. */
export function loadLines({ again = false } = {}) {
  if (isAsking || (state.status === 'ready' && !again)) {
    return
  }

  const number = (request += 1)
  const isNew = () => number === request
  isAsking = true
  late = []
  if (state.status !== 'ready') {
    show({ status: 'loading', index: null })
  }
  const asking = window.sona?.content
    ? window.sona.content.listLines('chosen')
    : Promise.reject(new Error(NOT_READY_MESSAGE))
  asking
    .then(
      (answer) => {
        if (isNew()) {
          state = { status: 'ready', index: new LineIndex(answer.lines, answer.words), language: answer.language }
          late.forEach((change) => change())
          show(state)
        }
      },
      (error: unknown) => {
        // The lines from before are still good.
        if (isNew() && state.status !== 'ready') {
          show({
            status: 'failed',
            index: null,
            // 404: an older version of the server runs again, and it does not have this yet.
            message: errorStatus(error) === 404 ? SERVER_UNREACHABLE_MESSAGE : explainError(error, 'The lines could not be loaded.'),
          })
        }
      },
    )
    .finally(() => {
      if (isNew()) {
        isAsking = false
        late = []
      }
    })
}

/** A lesson or the language is different now. An answer that is on its way is old too. */
export function forgetLines() {
  request += 1
  isAsking = false
  late = []
  if (state.status !== 'none') {
    show(NONE)
  }
}

function change(make: (index: LineIndex, language: MeaningLanguage) => void) {
  const apply = () => {
    if (state.status === 'ready') {
      make(state.index, state.language)
      show({ ...state })
    }
  }
  if (isAsking) {
    late.push(apply)
  }
  apply()
}

/** Claude said what the basic form of a word is. */
export const addKnownWord = (word: KnownWord) => change((index) => index.learn(word))

/** New translations of lines. Only the same Korean gets them. */
export function addLineTexts(
  lessonId: string,
  language: MeaningLanguage,
  texts: Array<{ number: number; korean: string; text: string }>,
) {
  change((index, shownLanguage) => {
    if (language !== shownLanguage) {
      return
    }
    const byNumber = new Map(texts.map((text) => [text.number, text]))
    for (const line of index.lines) {
      const text = line.lessonId === lessonId ? byNumber.get(line.number) : undefined
      if (text?.korean === line.korean) {
        line.text = text.text
      }
    }
  })
}

export const currentLines = () => state

export const useLessonLines = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    currentLines,
    () => NONE,
  )
