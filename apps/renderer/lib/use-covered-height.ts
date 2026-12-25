import { useLayoutEffect, useState, type RefObject } from 'react'

/** How many pixels of its parent a sheet at the bottom covers. 0 when it stands beside the text. */
export function useCoveredHeight(ref: RefObject<HTMLElement | null>, isOpen: boolean): number {
  const [height, setHeight] = useState(0)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || !isOpen) {
      setHeight(0)
      return
    }

    const measure = () => setHeight(getComputedStyle(element).position === 'absolute' ? element.offsetHeight : 0)
    measure()

    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [isOpen, ref])

  return height
}
