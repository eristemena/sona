'use client'

import { useCallback, useEffect, useState } from 'react'

import { FEWEST_CARD_WORDS } from '@sona/domain/content/card-lesson'
import type { CardLessonState } from '@sona/domain/contracts/content-library'

/** The state is asked after this, so a reason that was read does not come again. */
let closed: Promise<unknown> = Promise.resolve()

/** The learner read why the lesson was not saved. */
export function closeCardLesson() {
  closed = Promise.resolve(window.sona?.content.closeCardLesson()).catch(() => undefined)
}

/**
 * The lesson that the server makes from the cards. While it is made, the server is asked again and again. `null` when
 * the server did not say yet.
 */
export function useCardLesson(everyMs: number) {
  const [state, setState] = useState<CardLessonState | null>(null)
  const isMaking = state?.status === 'making'

  const check = useCallback(async (isWanted: () => boolean) => {
    try {
      await closed
      const next = await window.sona.content.getCardLesson()
      if (isWanted()) {
        setState(next)
      }
    } catch {
      // Without an answer, what is on the page stays. The next question can work.
    }
  }, [])

  useEffect(() => {
    let isOpen = true
    void check(() => isOpen)
    return () => {
      isOpen = false
    }
  }, [check])

  useEffect(() => {
    if (!isMaking) {
      return
    }

    let isOpen = true
    let timer = 0
    const wait = () => {
      timer = window.setTimeout(async () => {
        await check(() => isOpen)
        if (isOpen) {
          wait()
        }
      }, everyMs)
    }
    wait()
    return () => {
      isOpen = false
      window.clearTimeout(timer)
    }
  }, [check, everyMs, isMaking])

  return [state, setState] as const
}

/** If enough words were reviewed for a lesson. `null` until the server says it. */
export function useCanMakeCardLesson(isWanted: boolean) {
  const [canMake, setCanMake] = useState<boolean | null>(null)

  useEffect(() => {
    if (!isWanted) {
      return
    }

    let isOpen = true
    const answer = (value: boolean) => isOpen && setCanMake(value)
    void (async () => (await window.sona.content.getCardWords('chosen')).words.length >= FEWEST_CARD_WORDS)().then(answer, () =>
      answer(false),
    )
    return () => {
      isOpen = false
    }
  }, [isWanted])

  return canMake
}
