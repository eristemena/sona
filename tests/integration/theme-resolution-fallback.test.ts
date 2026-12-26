import { describe, expect, it } from 'vitest'

import { resolveThemePreference } from '../../packages/domain/src/settings/theme-preference.js'

describe('theme resolution fallback', () => {
  it('prefers the system theme for missing or invalid settings and falls back to dark otherwise', () => {
    expect(resolveThemePreference({ storedPreference: null, systemTheme: 'light' })).toEqual({
      source: 'default',
      themePreference: 'system',
      resolvedTheme: 'light',
    })

    expect(resolveThemePreference({ storedPreference: 'invalid' as never, systemTheme: null })).toEqual({
      source: 'invalid-setting-fallback',
      themePreference: 'system',
      resolvedTheme: 'dark',
    })
  })
})
