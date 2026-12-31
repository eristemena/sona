import { resolveThemePreference, type ResolvedTheme, type SystemTheme, type ThemePreferenceMode } from '../settings/theme-preference.js'

export type NavigationDestinationId = 'dashboard' | 'library' | 'settings'

export interface NavigationDestination {
  id: NavigationDestinationId
  label: string
  order: number
}

export interface ShellBootstrapState {
  appName: 'Sona'
  defaultDestination: NavigationDestinationId
  /** Only a page from before Phase 21 reads it. The page of now has its own list. */
  navigation: NavigationDestination[]
  themePreference: ThemePreferenceMode
  resolvedTheme: ResolvedTheme
  systemTheme: SystemTheme
}

export const DEFAULT_NAVIGATION_DESTINATIONS: NavigationDestination[] = [
  { id: 'dashboard', label: 'Today', order: 1 },
  { id: 'library', label: 'Library', order: 2 },
  { id: 'settings', label: 'Settings', order: 3 },
]

export function createShellBootstrapState(input: {
  defaultDestination?: NavigationDestinationId
  navigation?: NavigationDestination[]
  systemTheme: SystemTheme
  themePreference: ThemePreferenceMode
}): ShellBootstrapState {
  const resolved = resolveThemePreference({
    storedPreference: input.themePreference,
    systemTheme: input.systemTheme,
  })

  return {
    appName: 'Sona',
    defaultDestination: input.defaultDestination ?? 'dashboard',
    navigation: input.navigation ?? DEFAULT_NAVIGATION_DESTINATIONS,
    themePreference: resolved.themePreference,
    resolvedTheme: resolved.resolvedTheme,
    systemTheme: input.systemTheme,
  }
}