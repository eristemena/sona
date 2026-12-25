'use client'

import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { createDefaultReadingProgress, type ExposureLogEntry, type ReadingSessionProgress, type ReadingSessionSnapshot } from '@sona/domain/content'
import type { ReadingAudioAsset } from '@sona/domain/contracts/content-reading'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { explainError, NOT_READY_MESSAGE } from './web-api'

const NO_AUDIO = 'Audio is unavailable right now. You can still read the text.'

function getReadingApi(): WindowSona['reading'] | null {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    return null
  }

  return window.sona.reading
}

function createUnavailableAudioAsset(blockId: string, failureMessage: string): ReadingAudioAsset {
  return {
    blockId,
    state: 'unavailable',
    audioUrl: null,
    durationMs: null,
    modelId: '',
    voice: '',
    timings: [],
    failureMessage,
    fromCache: false,
  }
}

export function useReadingSession(contentItemId: string | null) {
  const [session, setSession] = useState<ReadingSessionSnapshot | null>(null)
  const [progress, setProgress] = useState<ReadingSessionProgress>(createDefaultReadingProgress())
  const [audioAsset, setAudioAsset] = useState<ReadingAudioAsset | null>(null)
  const [isLoadingSession, setIsLoadingSession] = useState(false)
  const [isLoadingAudio, setIsLoadingAudio] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadCount, setLoadCount] = useState(0)
  const progressRef = useRef(progress)
  const pendingExposureEntriesRef = useRef(new Map<string, ExposureLogEntry>())

  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  const activeBlock = useMemo(
    () => session?.blocks.find((block) => block.id === progress.activeBlockId) ?? null,
    [progress.activeBlockId, session?.blocks],
  )

  useEffect(() => {
    let active = true
    const readingApi = getReadingApi()

    if (!contentItemId || !readingApi) {
      setSession(null)
      setAudioAsset(null)
      setProgress(createDefaultReadingProgress())
      setErrorMessage(contentItemId ? NOT_READY_MESSAGE : null)
      setIsLoadingSession(false)
      return
    }

    setIsLoadingSession(true)
    setErrorMessage(null)

    void readingApi
      .getReadingSession(contentItemId)
      .then((snapshot) => {
        if (!active) {
          return
        }

        const activeBlockId = snapshot.progress.activeBlockId ?? snapshot.blocks[0]?.id ?? null

        startTransition(() => {
          setSession(snapshot)
          setProgress({
            activeBlockId,
            // The page was closed while it played. Nothing plays yet after a load.
            playbackState: ['playing', 'buffering'].includes(snapshot.progress.playbackState)
              ? 'paused'
              : snapshot.progress.playbackState,
            playbackRate: snapshot.progress.playbackRate,
            currentTimeMs: snapshot.progress.currentTimeMs,
            highlightedTokenIndex: snapshot.progress.highlightedTokenIndex,
          })
        })
      })
      .catch((error: unknown) => {
        if (!active) {
          return
        }

        setSession(null)
        setAudioAsset(null)
        setProgress(createDefaultReadingProgress())
        setErrorMessage(explainError(error, 'The lesson could not be loaded.'))
      })
      .finally(() => {
        if (active) {
          setIsLoadingSession(false)
        }
      })

    return () => {
      active = false
    }
  }, [contentItemId, loadCount])

  useEffect(() => {
    let active = true
    const readingApi = getReadingApi()

    if (!contentItemId || !progress.activeBlockId) {
      setAudioAsset(null)
      setIsLoadingAudio(false)
      return
    }

    if (!readingApi) {
      setAudioAsset(createUnavailableAudioAsset(progress.activeBlockId, NOT_READY_MESSAGE))
      setIsLoadingAudio(false)
      return
    }

    setIsLoadingAudio(true)

    void readingApi
      .ensureBlockAudio(progress.activeBlockId)
      .then((asset) => {
        if (active) {
          setAudioAsset(asset)
        }
      })
      .catch((error) => {
        if (active) {
          setAudioAsset(createUnavailableAudioAsset(progress.activeBlockId!, explainError(error, NO_AUDIO)))
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingAudio(false)
        }
      })

    return () => {
      active = false
    }
  }, [contentItemId, progress.activeBlockId])

  const flushPendingExposures = useCallback(() => {
    const readingApi = getReadingApi()
    if (!readingApi) {
      pendingExposureEntriesRef.current.clear()
      return
    }

    const entries = [...pendingExposureEntriesRef.current.values()]
    if (entries.length === 0) {
      return
    }

    pendingExposureEntriesRef.current.clear()
    void readingApi.flushExposureLog({ entries })
  }, [])

  useEffect(() => {
    const save = () => {
      if (!contentItemId) {
        return
      }

      const readingApi = getReadingApi()
      if (readingApi) {
        void readingApi.saveReadingProgress({
          contentItemId,
          ...progressRef.current,
        })
      }

      flushPendingExposures()
    }

    // React does not clean up when the page itself is closed or reloaded.
    window.addEventListener('pagehide', save)
    return () => {
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [contentItemId, flushPendingExposures])

  useEffect(() => {
    if (!activeBlock || progress.highlightedTokenIndex === null) {
      return
    }

    const token = activeBlock.tokens.find((entry) => entry.index === progress.highlightedTokenIndex)
    const tokenValue = token?.normalized?.trim() || token?.surface?.trim()
    if (!tokenValue) {
      return
    }

    const exposureKey = `${activeBlock.id}::${tokenValue}`
    if (pendingExposureEntriesRef.current.has(exposureKey)) {
      return
    }

    pendingExposureEntriesRef.current.set(exposureKey, {
      blockId: activeBlock.id,
      token: tokenValue,
      seenAt: Date.now(),
    })
  }, [activeBlock, progress.highlightedTokenIndex])

  function updateProgress(patch: Partial<ReadingSessionProgress>, options?: { persist?: boolean }) {
    setProgress((current) => {
      const next = { ...current, ...patch }
      progressRef.current = next

      if (options?.persist && contentItemId) {
        const readingApi = getReadingApi()
        if (readingApi) {
          void readingApi.saveReadingProgress({
            contentItemId,
            ...next,
          })
        }
      }

      return next
    })
  }

  function selectBlock(blockId: string, options?: { persist?: boolean }) {
    if (progressRef.current.activeBlockId === blockId) {
      if (options?.persist) {
        persistProgress()
      }
      return
    }

    updateProgress(
      {
        activeBlockId: blockId,
        playbackState: 'idle',
        currentTimeMs: 0,
        highlightedTokenIndex: null,
      },
      { persist: options?.persist ?? true },
    )
  }

  function persistProgress(patch?: Partial<ReadingSessionProgress>) {
    if (!contentItemId) {
      return
    }

    const next = { ...progressRef.current, ...patch }
    progressRef.current = next
    setProgress(next)

    const readingApi = getReadingApi()
    if (readingApi) {
      void readingApi.saveReadingProgress({
        contentItemId,
        ...next,
      })
    }
  }

  function refreshActiveBlockAudio() {
    const readingApi = getReadingApi()
    if (!readingApi || !progress.activeBlockId) {
      return
    }

    setIsLoadingAudio(true)
    void readingApi
      .ensureBlockAudio(progress.activeBlockId)
      .then((asset) => {
        setAudioAsset(asset)
      })
      .catch((error) => {
        setAudioAsset(createUnavailableAudioAsset(progress.activeBlockId!, explainError(error, NO_AUDIO)))
      })
      .finally(() => {
        setIsLoadingAudio(false)
      })
  }

  function closeSession() {
    persistProgress()
    flushPendingExposures()
  }

  return {
    session,
    progress,
    // A new clip can take seconds. The clip of the sentence before must not play for this one.
    audioAsset: audioAsset?.blockId === progress.activeBlockId ? audioAsset : null,
    activeBlock,
    isLoadingSession,
    isLoadingAudio,
    errorMessage,
    updateProgress,
    persistProgress,
    selectBlock,
    refreshActiveBlockAudio,
    reloadSession: () => setLoadCount((count) => count + 1),
    closeSession,
  }
}