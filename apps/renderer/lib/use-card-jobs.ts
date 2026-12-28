'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { CardWork } from '@sona/domain/content/card-work'
import type { CardKindsSnapshot, CardTextsSnapshot, MeaningLanguage } from '@sona/domain/contracts/window-sona'

import { explainError } from './web-api'

const EVERY_MS = 2000

/** Something that Claude writes for many cards. `Choice` says for which ones. */
interface CardJob<Snapshot extends { work: CardWork }, Choice extends string> {
  get: () => Promise<Snapshot>
  start: (choice: Choice) => Promise<Snapshot>
  close: () => Promise<Snapshot>
  /** The choice that this work is for. Null without work. */
  choiceOf: (work: Snapshot['work']) => Choice | null
  countMissing: (snapshot: Snapshot, choice: Choice) => number
}

/** The state is asked after this, so a reason that was read does not come again. */
const closed = new Map<object, Promise<unknown>>()

const TEXTS: CardJob<CardTextsSnapshot, MeaningLanguage> = {
  get: () => window.sona.review.getCardTexts(),
  start: (language) => window.sona.review.startCardTexts(language),
  close: async () => window.sona.review.closeCardTexts(),
  choiceOf: (work) => (work.status === 'none' ? null : work.language),
  countMissing: ({ missing }, language) => missing[language],
}
const KINDS: CardJob<CardKindsSnapshot, 'all'> = {
  get: () => window.sona.review.getCardKinds(),
  start: () => window.sona.review.startCardKinds(),
  close: async () => window.sona.review.closeCardKinds(),
  choiceOf: () => 'all',
  countMissing: ({ missing }) => missing,
}

/** The texts of the cards that miss this language. */
export const useCardTexts = (language: MeaningLanguage) => useCardJob(TEXTS, language)
/** The kinds of the words, for the cards from before. */
export const useCardKinds = () => useCardJob(KINDS, 'all')

/**
 * How many cards miss something, and what Claude writes now. While it writes, the server is asked again and again.
 * `snapshot` is null until the server said it.
 */
function useCardJob<Snapshot extends { work: CardWork }, Choice extends string>(job: CardJob<Snapshot, Choice>, chosen: Choice) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  /** The choice that got ready while this page was open. */
  const [ready, setReady] = useState<Choice | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [isStarting, setIsStarting] = useState(false)
  const isOpen = useRef(true)
  /** The one that Claude writes, or wrote until a moment ago. */
  const writing = useRef<Choice | null>(null)

  const take = useCallback((next: Snapshot) => {
    if (!isOpen.current) {
      return
    }
    if (next.work.status === 'writing') {
      writing.current = job.choiceOf(next.work)
      setReady(null)
    } else {
      if (writing.current && job.countMissing(next, writing.current) === 0) {
        setReady(writing.current)
      }
      writing.current = null
    }
    setSnapshot(next)
  }, [job])

  const check = useCallback(async () => {
    try {
      await closed.get(job)
      take(await job.get())
    } catch {
      // Without an answer, what is on the page stays. The next question can work.
    }
  }, [job, take])

  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])
  // Also after another choice, because the number can be old by then.
  useEffect(() => {
    setFailure(null)
    void check()
  }, [check, chosen])

  const isWriting = snapshot?.work.status === 'writing'
  useEffect(() => {
    if (!isWriting) {
      return
    }

    let isWanted = true
    let timer = 0
    const wait = () => {
      timer = window.setTimeout(async () => {
        await check()
        if (isWanted) {
          wait()
        }
      }, EVERY_MS)
    }
    wait()
    return () => {
      isWanted = false
      window.clearTimeout(timer)
    }
  }, [check, isWriting])

  // The learner read why it stopped, so next time the normal offer stands there.
  const wasRead = useRef(false)
  useEffect(() => {
    const work = snapshot?.work
    wasRead.current =
      work?.status === 'stopped' && job.choiceOf(work) === chosen
  }, [chosen, job, snapshot])
  useEffect(
    () => () => {
      if (wasRead.current) {
        closed.set(job, job.close().catch(() => undefined))
      }
    },
    [job],
  )

  async function start() {
    setIsStarting(true)
    setFailure(null)
    try {
      const next = await job.start(chosen)
      writing.current = chosen
      take(next)
    } catch (error) {
      if (isOpen.current) {
        setFailure(explainError(error, 'Sona could not start.'))
      }
    }
    if (isOpen.current) {
      setIsStarting(false)
    }
  }

  const isReady = snapshot !== null && ready === chosen && job.countMissing(snapshot, chosen) === 0
  return { failure, isReady, isStarting, snapshot, start }
}
