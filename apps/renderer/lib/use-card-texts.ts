'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { CardTextsSnapshot, MeaningLanguage } from '@sona/domain/contracts/window-sona'

import { explainError } from './web-api'

const EVERY_MS = 2000

/** The state is asked after this, so a reason that was read does not come again. */
let closed: Promise<unknown> = Promise.resolve()

/**
 * How many cards miss a language, and what Claude writes now. While it writes, the server is asked again and again.
 * `snapshot` is null until the server said it.
 */
export function useCardTexts(chosen: MeaningLanguage) {
  const [snapshot, setSnapshot] = useState<CardTextsSnapshot | null>(null)
  /** The language that got ready while this page was open. */
  const [ready, setReady] = useState<MeaningLanguage | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [isStarting, setIsStarting] = useState(false)
  const isOpen = useRef(true)
  /** The one that Claude writes, or wrote until a moment ago. */
  const writing = useRef<MeaningLanguage | null>(null)

  const take = useCallback((next: CardTextsSnapshot) => {
    if (!isOpen.current) {
      return
    }
    const { missing, work } = next
    if (work.status === 'writing') {
      writing.current = work.language
      setReady(null)
    } else {
      if (writing.current && missing[writing.current] === 0) {
        setReady(writing.current)
      }
      writing.current = null
    }
    setSnapshot(next)
  }, [])

  const check = useCallback(async () => {
    try {
      await closed
      take(await window.sona.review.getCardTexts())
    } catch {
      // Without an answer, what is on the page stays. The next question can work.
    }
  }, [take])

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
    wasRead.current = snapshot?.work.status === 'stopped' && snapshot.work.language === chosen
  }, [chosen, snapshot])
  useEffect(
    () => () => {
      if (wasRead.current) {
        closed = Promise.resolve(window.sona?.review.closeCardTexts()).catch(() => undefined)
      }
    },
    [],
  )

  async function start() {
    setIsStarting(true)
    setFailure(null)
    try {
      const next = await window.sona.review.startCardTexts(chosen)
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

  return { failure, isReady: ready === chosen && snapshot?.missing[chosen] === 0, isStarting, snapshot, start }
}
