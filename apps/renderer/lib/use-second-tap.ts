import { useEffect, useLayoutEffect, useRef } from 'react'

/** A double tap is faster than this, and nobody reads a meaning and chooses a rating in this time. */
const SECOND_TAP_MS = 700
/** Two taps are never at exactly the same place. Android uses this distance for a double tap. */
const SAME_PLACE_PX = 100

/**
 * After a tap changed the page, something else is under the finger. A second tap at the same place then does nothing for
 * a moment, whatever is there now. `page` is another text after each such change. Keys are never stopped.
 */
export function useSecondTap(page: string) {
  const lastTap = useRef<MouseEvent | null>(null)
  const change = useRef<{ tap: MouseEvent | null; at: number }>({ tap: null, at: 0 })

  useLayoutEffect(() => {
    change.current = { tap: lastTap.current, at: performance.now() }
  }, [page])

  useEffect(() => {
    const isSecondTap = (event: MouseEvent) => {
      const { at, tap } = change.current
      return (
        // Enter or space on a button makes a click with 0.
        event.detail > 0 &&
        tap !== null &&
        performance.now() - at < SECOND_TAP_MS &&
        Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) < SAME_PLACE_PX
      )
    }
    const stop = (event: MouseEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    const onClick = (event: MouseEvent) => {
      if (isSecondTap(event)) {
        stop(event)
      } else {
        lastTap.current = event.detail > 0 ? event : null
      }
    }
    // Otherwise a button gets the focus, and space presses it.
    const onMouseDown = (event: MouseEvent) => {
      if (isSecondTap(event)) {
        stop(event)
      }
    }
    const onKeyDown = () => {
      lastTap.current = null
    }

    window.addEventListener('click', onClick, true)
    window.addEventListener('mousedown', onMouseDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('mousedown', onMouseDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [])
}
