// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ContentLibraryScreen } from '../../apps/renderer/components/library/content-library-screen.js'
import type { WindowSona } from '../../packages/domain/src/contracts/window-sona.js'
import { openAddress } from '../setup/address.js'

describe('library import dialog accessibility', () => {
  beforeEach(() => {
    window.sona = {
      shell: { getBootstrapState: vi.fn() },
      settings: {
        getThemePreference: vi.fn(),
        setThemePreference: vi.fn(),
        subscribeThemeChanges: vi.fn(() => () => undefined),
      },
      content: {
        listLibraryItems: vi.fn(async () => []),
        getContentBlocks: vi.fn(async () => []),
        importSrt: vi.fn(),
        createArticleFromPaste: vi.fn(),
        createArticleFromUrl: vi.fn(),
        generatePracticeSentences: vi.fn(),
        deleteContent: vi.fn(),
      },
      reading: {
        getReadingSession: vi.fn(),
        ensureBlockAudio: vi.fn(),
        lookupWord: vi.fn(),
        explainGrammar: vi.fn(),
        addToDeck: vi.fn(),
        getWordStudyStatus: vi.fn(),
        saveReadingProgress: vi.fn(),
        flushExposureLog: vi.fn(),
      },
    } as unknown as WindowSona
  })

  afterEach(() => {
    cleanup()
  })

  it('shows the empty state, and Add a lesson has a way back', async () => {
    const user = userEvent.setup()

    openAddress('/library')
    render(<ContentLibraryScreen />)

    expect(await screen.findByText('No lessons yet')).toBeInTheDocument()
    expect(
      screen.getByText('Add a text that you want to read. Sona cuts it into sentences and reads it to you.'),
    ).toBeInTheDocument()

    const results = screen.getByRole('region', { name: 'Lessons' })
    await user.click(within(results).getByRole('button', { name: 'Add a lesson' }))

    expect(screen.getByRole('region', { name: 'Add a lesson' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Back to Library' }))

    expect(await screen.findByText('No lessons yet')).toBeInTheDocument()
  })
})