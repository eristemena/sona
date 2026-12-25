import { useEffect } from 'react'

/** The name in the browser tab. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} - Sona`
  }, [title])
}
