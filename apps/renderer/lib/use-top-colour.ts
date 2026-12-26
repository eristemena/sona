import { useEffect } from 'react'

const OWN_WINDOW = '(display-mode: standalone)'
const DARK_PHONE = '(prefers-color-scheme: dark)'

/** The strip with the clock gets the background of the page. */
function tellColour() {
  let line = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!line) {
    line = document.createElement('meta')
    line.name = 'theme-color'
    document.head.append(line)
  }
  line.content = getComputedStyle(document.documentElement).backgroundColor
}

/**
 * In its own window, an iPhone before iOS 26 must be told the colour of the strip with the clock.
 * A newer one looks at the page itself. Each page can have another colour, and so can each choice in Settings.
 */
export function useTopColour(pageName: string | undefined) {
  useEffect(() => {
    if (window.matchMedia?.(OWN_WINDOW).matches) {
      tellColour()
    }
  }, [pageName])

  useEffect(() => {
    if (!window.matchMedia?.(OWN_WINDOW).matches) {
      return
    }

    const choice = new MutationObserver(tellColour)
    choice.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    const phone = window.matchMedia(DARK_PHONE)
    phone.addEventListener('change', tellColour)
    // On its side, a phone is wide, and then the Library stands on the desk.
    window.addEventListener('resize', tellColour)
    return () => {
      choice.disconnect()
      phone.removeEventListener('change', tellColour)
      window.removeEventListener('resize', tellColour)
    }
  }, [])
}
