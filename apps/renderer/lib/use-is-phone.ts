import { useSyncExternalStore } from 'react'

// The breakpoint "tablet" in globals.css is one pixel more.
const PHONE = '(max-width: 640px)'
const getQuery = () => (typeof window === 'undefined' ? undefined : window.matchMedia?.(PHONE))

function subscribe(onChange: () => void) {
  const query = getQuery()
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

/** Only for what CSS cannot do: another text, or a page in steps. */
export const useIsPhone = () => useSyncExternalStore(subscribe, () => getQuery()?.matches ?? false, () => false)
