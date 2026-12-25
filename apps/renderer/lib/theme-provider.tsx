'use client'

import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react'

import type { ResolvedTheme, ThemePreferenceMode } from '@sona/domain/contracts/window-sona'

import { fallbackShellBootstrapState, loadShellBootstrapState } from './shell-bootstrap'
import { applyThemePreference } from './theme-storage'

interface ThemeContextValue {
  themePreference: ThemePreferenceMode
  resolvedTheme: ResolvedTheme
  setThemePreference: (mode: ThemePreferenceMode) => Promise<void>
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: PropsWithChildren) {
  const [themePreference, setThemePreferenceState] = useState<ThemePreferenceMode>('system')
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light')

  useEffect(() => {
    let isActive = true

    void loadShellBootstrapState().then((bootstrapState) => {
      // Without an answer, the page keeps the colours it started with.
      if (!isActive || bootstrapState === fallbackShellBootstrapState) {
        return
      }

      setThemePreferenceState(bootstrapState.themePreference)
      setResolvedTheme(bootstrapState.resolvedTheme)
      applyThemePreference(bootstrapState.themePreference)
    })

    if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
      return () => {
        isActive = false
      }
    }

    const unsubscribe = window.sona.settings.subscribeThemeChanges((update) => {
      setThemePreferenceState(update.themePreference)
      setResolvedTheme(update.resolvedTheme)
      applyThemePreference(update.themePreference)
    })

    return () => {
      isActive = false
      unsubscribe()
    }
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({
      themePreference,
      resolvedTheme,
      async setThemePreference(mode) {
        if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
          setThemePreferenceState(mode)
          return
        }

        const update = await window.sona.settings.setThemePreference(mode)
        setThemePreferenceState(update.themePreference)
        setResolvedTheme(update.resolvedTheme)
        applyThemePreference(update.themePreference)
      },
    }),
    [resolvedTheme, themePreference],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useThemeContext() {
  const context = useContext(ThemeContext)

  if (!context) {
    throw new Error('useThemeContext must be used within ThemeProvider.')
  }

  return context
}