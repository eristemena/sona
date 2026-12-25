import type { Metadata } from 'next'
import { PropsWithChildren } from 'react'

import { ThemeProvider } from '../lib/theme-provider'
import { SAVED_THEME_SCRIPT } from '../lib/theme-storage'

import './globals.css'
import { WebApiBridge } from './web-api-bridge'

export const metadata: Metadata = {
  title: 'Sona',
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

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Before the page is drawn, or it starts in the other colours. */}
        <script dangerouslySetInnerHTML={{ __html: SAVED_THEME_SCRIPT }} />
        {/* Made by scripts/copy-fonts.mjs. This address works on the web and in the desktop app. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link href="./fonts/fonts.css" rel="stylesheet" />
      </head>
      <body>
        <WebApiBridge />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
