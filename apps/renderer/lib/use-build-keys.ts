'use client'

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

import { isPageKey } from './page-key'
import type { Round } from './use-build-round'

const isVoiceKey = ({ code, key }: KeyboardEvent) =>
  ['h', 'ㅗ'].includes(key.toLowerCase()) || (key === 'Process' && code === 'KeyH')

/** Enter is the large button, also from a word and from the voice. Every other button and link has its own Enter. */
const hasOwnEnter = (target: Element | null) =>
  Boolean(target?.closest('button, a') && !target.closest('[data-part], [data-tray], [data-place]'))

export function useBuildKeys({ place, pressMain, takeBackLast, voice }: Round) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target instanceof Element ? event.target : null
      if (event.key === 'Enter' && event.repeat) {
        // A held key would press the button again and again.
        event.preventDefault()
      }
      if (!isPageKey(event)) {
        return
      }

      const action = /^\d$/.test(event.key)
        ? () => place((Number(event.key) + 9) % 10)
        : event.key === 'Backspace'
          ? takeBackLast
          : isVoiceKey(event)
            ? voice.toggle
            : event.key === 'Enter' && !hasOwnEnter(target)
              ? pressMain
              : null
      if (action) {
        event.preventDefault()
        action()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })
}

/** Moves the focus with the steps of a round, so that the keyboard always works. */
export function useBuildFocus(ref: RefObject<HTMLElement | null>, { index, main, step, words }: Round) {
  const last = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const element = ref.current
    const remember = ({ target }: FocusEvent) => {
      last.current = target as HTMLElement
    }
    element?.addEventListener('focusin', remember)
    return () => element?.removeEventListener('focusin', remember)
  }, [ref])

  const focus = (selector: string) => ref.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
  const goal = step === 'line' || (step === 'listen' && main === 'play') ? 'main' : step === 'listen' ? 'voice' : null
  useLayoutEffect(() => {
    if (goal) {
      focus(`[data-part=${goal}]`)
    }
  }, [goal, index])

  // The button with the focus is gone: go to where its word is now, or to the next one.
  useLayoutEffect(() => {
    const lost = last.current
    if (!lost || lost.isConnected || document.activeElement !== document.body) {
      return
    }
    const wasInTray = lost.dataset.tray !== undefined
    const number = Number(lost.dataset.tray ?? lost.dataset.number ?? -1)
    const waiting = words ? words.tray.flatMap((_, one) => (words.places.includes(one) ? [] : [one])) : []
    const next = wasInTray
      ? (waiting.find((one) => one > number) ?? waiting[0])
      : waiting.find((one) => one === number)
    focus(next === undefined ? '[data-part=main]' : `button[data-tray="${next}"]`)
  })
}
