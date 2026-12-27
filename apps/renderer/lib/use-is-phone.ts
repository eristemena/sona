import { useSyncExternalStore } from 'react'

// The breakpoint "tablet" in globals.css is one pixel more.
const PHONE = '(max-width: 640px)'
/** The variant "low" in globals.css is the same. */
const LOW_PHONE = '(max-width: 640px) and (max-height: 759px)'

function watch(media: string) {
  const getQuery = () => (typeof window === 'undefined' ? undefined : window.matchMedia?.(media))
  return {
    subscribe(onChange: () => void) {
      const query = getQuery()
      query?.addEventListener('change', onChange)
      return () => query?.removeEventListener('change', onChange)
    },
    matches: () => getQuery()?.matches ?? false,
  }
}
const phone = watch(PHONE)
const lowPhone = watch(LOW_PHONE)

/** Only for what CSS cannot do: another text, or a page in steps. */
export const useIsPhone = () => useSyncExternalStore(phone.subscribe, phone.matches, () => false)
export const useIsLowPhone = () => useSyncExternalStore(lowPhone.subscribe, lowPhone.matches, () => false)
