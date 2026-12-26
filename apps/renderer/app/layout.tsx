import { randomUUID } from 'node:crypto'

import type { Metadata, Viewport } from 'next'
import { PropsWithChildren } from 'react'

import { ThemeProvider } from '../lib/theme-provider'
import { SAVED_THEME_SCRIPT } from '../lib/theme-storage'

import './globals.css'
import { WebApiBridge } from './web-api-bridge'

export const metadata: Metadata = {
  description: 'Private Korean study app.',
  // The server has these files, next to its login page.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: { url: '/apple-touch-icon.png', sizes: '180x180' },
  },
}

/** Without this, an iPhone does not say how much room its line at the bottom needs. */
export const viewport: Viewport = { viewportFit: 'cover' }

/** Another one for every build. The server reads it in the page too, and so an open page sees that it is old. */
const version = randomUUID()

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    // Chrome would put an English word in every square. The first mark stops "Translate" in its menu.
    <html lang="en" suppressHydrationWarning translate="no">
      <head>
        {/* The second one stops its question. It must stand directly in the head. */}
        <meta name="google" content="notranslate" />
        {/* Not in `metadata`: Next.js adds that one late, and then the name of the page is gone. */}
        <title>Sona</title>
        {/* The desktop app has no server and no home screen. */}
        {process.env.SONA_DESKTOP ? null : (
          <>
            <meta name="sona-version" content={version} />
            {/* The first one could stay in a phone for a day, so this has another address. */}
            <link href="/manifest.webmanifest?v=2" rel="manifest" />
          </>
        )}
        {/* Before the page is drawn, or it starts in the other colours. */}
        <script dangerouslySetInnerHTML={{ __html: SAVED_THEME_SCRIPT }} />
        {/* Made by scripts/copy-fonts.mjs. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link href={`${process.env.SONA_DESKTOP ? './' : '/'}fonts/fonts.css`} rel="stylesheet" />
      </head>
      <body>
        <WebApiBridge />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
