'use client'

import { installWebSonaApi } from '../lib/web-api'

// Runs when the bundle loads, before any component reads `window.sona`.
installWebSonaApi()

export function WebApiBridge() {
  return null
}
