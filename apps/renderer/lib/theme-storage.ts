import type { ThemePreferenceMode } from '@sona/domain/contracts/window-sona'

// The server has the choice. This copy is only for the first moment of a page.
const KEY = 'sona-theme'

export const SAVED_THEME_SCRIPT = `try{var t=localStorage.getItem('${KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`

export function applyThemePreference(mode: ThemePreferenceMode) {
  if (mode === 'system') {
    delete document.documentElement.dataset.theme
  } else {
    document.documentElement.dataset.theme = mode
  }

  try {
    localStorage.setItem(KEY, mode)
  } catch {
    // Without this copy the page only starts in the colours of the computer.
  }
}
