'use client'

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

import { isPageKey } from './page-key'
import type { ExerciseSteps } from './use-exercise-round'

/** With a Korean keyboard, the same key gives another letter, or only its place. */
const isLetterKey = ({ code, key }: KeyboardEvent, latin: string, korean: string) =>
  [latin, korean].includes(key.toLowerCase()) || (key === 'Process' && code === `Key${latin.toUpperCase()}`)

const FORM_KEYS = [
  ['a', 'ㅁ'],
  ['s', 'ㄴ'],
  ['d', 'ㅇ'],
] as const

/** Enter is the large button, also from a piece, a form, the paper and the voice. Every other button and link has its own Enter. */
const hasOwnEnter = (target: Element | null) =>
  Boolean(
    target?.closest('button, a') &&
      !target.closest('[data-part], [data-tray], [data-form], [data-place], [data-gap], [data-verb]'),
  )

function usePageKeys(read: (event: KeyboardEvent) => (() => void) | null | undefined) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Enter' && event.repeat) {
        // A held key would press the button again and again.
        event.preventDefault()
      }
      const action = isPageKey(event) && read(event)
      if (action) {
        event.preventDefault()
        action()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })
}

export function useExerciseKeys({ buildAgain, canBuildAgain, choose, isOver, line, move, place, pressMain, step, takeBackLast, voice }: ExerciseSteps) {
  usePageKeys((event) => {
    if (event.key === 'Enter') {
      return hasOwnEnter(event.target instanceof Element ? event.target : null) ? null : pressMain
    }
    if (canBuildAgain && isLetterKey(event, 'r', 'ㄱ')) {
      return buildAgain
    }
    if (isOver) {
      return step.kind === 'line' && isLetterKey(event, 'h', 'ㅗ') ? voice.toggle : null
    }

    const form = FORM_KEYS.findIndex(([latin, korean]) => isLetterKey(event, latin, korean))
    return /^\d$/.test(event.key)
      ? () => place((Number(event.key) + 9) % 10)
      : event.key === 'Backspace'
        ? takeBackLast
        : event.key === 'ArrowLeft'
          ? () => move(-1)
          : event.key === 'ArrowRight'
            ? () => move(1)
            : form >= 0
              ? () => choose(line.forms[form] ?? null)
              : null
  })
}

/** The key B, only while its button is there. */
export const useBreakdownKey = (toggle: () => void) =>
  usePageKeys((event) => (isLetterKey(event, 'b', 'ㅠ') ? toggle : null))

/** Moves the focus with the steps of a round, so that the keyboard always works. */
export function useExerciseFocus(ref: RefObject<HTMLElement | null>, { index, isOver, pieces }: ExerciseSteps) {
  const last = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const element = ref.current
    const remember = ({ target }: FocusEvent) => {
      last.current = target as HTMLElement
    }
    element?.addEventListener('focusin', remember)
    return () => element?.removeEventListener('focusin', remember)
  }, [ref])

  const focus = (selector: string) => {
    const element = ref.current?.querySelector<HTMLElement>(selector)
    element?.focus({ preventScroll: true })
    return Boolean(element)
  }
  useLayoutEffect(() => void focus('[data-part=main]'), [index, isOver])

  // The button with the focus is gone: go to where its piece is now, or to the next one.
  useLayoutEffect(() => {
    const lost = last.current
    if (!lost || lost.isConnected || document.activeElement !== document.body) {
      return
    }
    const { number, tray, verb } = lost.dataset
    const waiting = pieces.tray.keys().filter((one) => !pieces.line.includes(one)).toArray()
    const next = tray === undefined ? number : (waiting.find((one) => one > Number(tray)) ?? undefined)
    if (
      !(next !== undefined && focus(`button[data-tray="${next}"]`)) &&
      !(verb !== undefined && focus(`button[data-form="${verb}"]`)) &&
      !(tray !== undefined && focus('button[data-form]'))
    ) {
      focus('[data-part=main]')
    }
  })
}
