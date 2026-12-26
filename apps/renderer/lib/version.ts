/** Remembers for which version of the server this window was loaded again. */
const KEY = 'sona-loaded-for'

let serverVersion: string | null = null

/** Each good answer of the server says its version. An older server says nothing. */
export function reportVersion(version: string | null) {
  serverVersion = version
}

/** The build wrote it in the page. */
const pageVersion = () => document.querySelector<HTMLMetaElement>('meta[name="sona-version"]')?.content ?? null

export function hasNewVersion() {
  const version = pageVersion()
  return version !== null && serverVersion !== null && version !== serverVersion
}

/** Loads the page again, but only once for each version, so it can never go on for ever. */
export function loadNewVersion(): boolean {
  if (!hasNewVersion()) {
    return false
  }

  try {
    if (sessionStorage.getItem(KEY) === serverVersion) {
      return false
    }
    sessionStorage.setItem(KEY, serverVersion!)
  } catch {
    // Without this memory it could go on for ever.
    return false
  }

  window.location.reload()
  return true
}
