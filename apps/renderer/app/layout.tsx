import type { Metadata } from 'next'
import { PropsWithChildren } from 'react'

import { ThemeProvider } from '../lib/theme-provider'

import './globals.css'
import { WebApiBridge } from './web-api-bridge'

export const metadata: Metadata = {
  title: 'Sona - App Shell',
  description: 'Local-first Korean study desktop shell.',
}

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>
        <WebApiBridge />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}