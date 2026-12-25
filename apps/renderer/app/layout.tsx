import type { Metadata } from 'next'
import { PropsWithChildren } from 'react'

import { ThemeProvider } from '../lib/theme-provider'

import './globals.css'
import { WebApiBridge } from './web-api-bridge'

export const metadata: Metadata = {
  title: 'Sona - App Shell',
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

// Here and not in globals.css: this address works on the web and in the desktop app.
const FONT = `@font-face {
  font-family: Pretendard;
  src: url(./fonts/PretendardVariable.woff2) format("woff2");
  font-weight: 45 920;
  font-display: swap;
}`

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: FONT }} />
      </head>
      <body>
        <WebApiBridge />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}