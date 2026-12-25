import { useEffect, useState } from 'react'

const LOADING_AFTER_MS = 500
const LONG_AFTER_MS = 5000

/** What the page says while the learner waits for a voice. A short wait says nothing. */
export function useWait(isWaiting: boolean): 'none' | 'loading' | 'long' {
  const [wait, setWait] = useState<'none' | 'loading' | 'long'>('none')

  useEffect(() => {
    if (!isWaiting) {
      return
    }

    const loading = window.setTimeout(() => setWait('loading'), LOADING_AFTER_MS)
    const long = window.setTimeout(() => setWait('long'), LONG_AFTER_MS)
    return () => {
      window.clearTimeout(loading)
      window.clearTimeout(long)
      setWait('none')
    }
  }, [isWaiting])

  return isWaiting ? wait : 'none'
}
