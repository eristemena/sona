'use client'

import { useEffect, useState } from 'react'

import { installWebSonaApi, SERVER_STATUS_EVENT, SERVER_UNREACHABLE_MESSAGE } from '../lib/web-api'

// Runs when the bundle loads, before any component reads `window.sona`.
installWebSonaApi()

export function WebApiBridge() {
  const [unreachable, setUnreachable] = useState(false)

  useEffect(() => {
    const onStatus = (event: Event) => setUnreachable((event as CustomEvent<boolean>).detail)
    window.addEventListener(SERVER_STATUS_EVENT, onStatus)
    return () => window.removeEventListener(SERVER_STATUS_EVENT, onStatus)
  }, [])

  if (!unreachable) {
    return null
  }

  return (
    <p
      className="fixed inset-x-0 top-0 z-50 border-b border-(--border) bg-(--bg-elevated) px-4 py-2 text-center text-[13px] text-(--text-primary)"
      role="alert"
    >
      {SERVER_UNREACHABLE_MESSAGE}
    </p>
  )
}
