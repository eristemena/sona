'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { HomeDashboardSnapshot } from '@sona/domain/content/home-dashboard'

import { useFreshNumbers } from './use-return'
import { explainError, NOT_READY_MESSAGE } from './web-api'

function getShellApi() {
  if (
    typeof window === 'undefined' ||
    typeof window.sona === 'undefined' ||
    typeof window.sona.shell?.getHomeDashboard !== 'function'
  ) {
    return null
  }

  return window.sona.shell
}

export function useHomeDashboard() {
  const [snapshot, setSnapshot] = useState<HomeDashboardSnapshot | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const latestRequest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latestRequest.current
    const isLatest = () => request === latestRequest.current

    const shellApi = getShellApi()
    if (!shellApi) {
      setErrorMessage(NOT_READY_MESSAGE)
      setIsLoading(false)
      return
    }

    setIsLoading(true)

    try {
      const nextSnapshot = await shellApi.getHomeDashboard('chosen')
      if (isLatest()) {
        setSnapshot(nextSnapshot)
        setErrorMessage(null)
      }
    } catch (error) {
      if (isLatest()) {
        setErrorMessage(explainError(error, 'Today could not be loaded.'))
      }
    } finally {
      if (isLatest()) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    void reload()

    return () => {
      latestRequest.current += 1
    }
  }, [reload])
  // What is on the page stays until then.
  useFreshNumbers(() => void reload())

  return {
    snapshot,
    isLoading,
    errorMessage,
    reload,
  }
}