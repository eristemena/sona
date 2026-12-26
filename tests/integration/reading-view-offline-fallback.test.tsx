// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ReadingView } from '../../apps/renderer/components/reading/reading-view.js'
import type { WindowSona } from '../../packages/domain/src/contracts/window-sona.js'
import { pretendMedia } from '../setup/media.js'

describe('reading view offline fallback integration', () => {
  beforeEach(() => void pretendMedia())
  afterEach(() => {
    vi.restoreAllMocks()
    cleanup()
  })

  it('keeps text-first reading available when block audio cannot be generated', async () => {
    window.sona = {
      shell: { getBootstrapState: vi.fn() },
      settings: {
        getThemePreference: vi.fn(),
        setThemePreference: vi.fn(),
        subscribeThemeChanges: vi.fn(() => () => undefined),
      },
      content: {
        listLibraryItems: vi.fn(),
        getContentBlocks: vi.fn(),
        importSrt: vi.fn(),
        createArticleFromPaste: vi.fn(),
        createArticleFromUrl: vi.fn(),
        generatePracticeSentences: vi.fn(),
        deleteContent: vi.fn(),
      },
      reading: {
        getReadingSession: vi.fn(async () => ({
          contentItemId: 'item-1',
          itemTitle: 'Offline reading practice',
          provenanceLabel: 'Article paste',
          provenanceDetail: 'No-key fallback validation.',
          squares: true,
          keepPlaying: true,
          blocks: [
            {
              id: 'block-1',
              contentItemId: 'item-1',
              korean: '오늘도 천천히 읽어요',
              romanization: null,
              audioOffset: null,
              sentenceOrdinal: 1,
              tokens: [
                { index: 0, surface: '오늘도' },
                { index: 1, surface: '천천히' },
                { index: 2, surface: '읽어요' },
              ],
            },
          ],
          progress: {
            activeBlockId: 'block-1',
            playbackState: 'idle',
            playbackRate: 1,
            currentTimeMs: 0,
            highlightedTokenIndex: null,
          },
        })),
        ensureBlockAudio: vi.fn(async () => ({
          blockId: 'block-1',
          state: 'unavailable',
          audioUrl: null,
          durationMs: null,
          modelId: 'gpt-4o-mini-tts',
          voice: 'alloy',
          fromCache: false,
          timings: [],
          failureMessage: 'Sona has no key for the voice service yet.',
        })),
        lookupWord: vi.fn(),
        explainGrammar: vi.fn(),
        addToDeck: vi.fn(),
        saveReadingProgress: vi.fn(async () => undefined),
        flushExposureLog: vi.fn(async () => ({ written: 0 })),
      },
    } as unknown as WindowSona

    render(<ReadingView contentItemId="item-1" onBack={vi.fn()} />)

    expect(await screen.findByRole('button', { name: '오늘도' })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Play' }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
      expect(screen.getByText('Sona has no key for the voice service yet.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    })
  })

  it('restores saved playback controls offline while keeping audio safely unavailable', async () => {
    window.sona = {
      shell: { getBootstrapState: vi.fn() },
      settings: {
        getThemePreference: vi.fn(),
        setThemePreference: vi.fn(),
        subscribeThemeChanges: vi.fn(() => () => undefined),
      },
      content: {
        listLibraryItems: vi.fn(),
        getContentBlocks: vi.fn(),
        importSrt: vi.fn(),
        createArticleFromPaste: vi.fn(),
        createArticleFromUrl: vi.fn(),
        generatePracticeSentences: vi.fn(),
        deleteContent: vi.fn(),
      },
      reading: {
        getReadingSession: vi.fn(async () => ({
          contentItemId: 'item-1',
          itemTitle: 'Offline reading resume',
          provenanceLabel: 'Article paste',
          provenanceDetail: 'Saved playback state should remain visible offline.',
          squares: true,
          keepPlaying: true,
          speed: 'normal',
          blocks: [
            {
              id: 'block-1',
              contentItemId: 'item-1',
              korean: '오늘도 천천히 읽어요',
              romanization: null,
              audioOffset: null,
              sentenceOrdinal: 1,
              tokens: [
                { index: 0, surface: '오늘도' },
                { index: 1, surface: '천천히' },
                { index: 2, surface: '읽어요' },
              ],
            },
          ],
          progress: {
            activeBlockId: 'block-1',
            playbackState: 'paused',
            playbackRate: 1.2,
            currentTimeMs: 900,
            highlightedTokenIndex: 1,
          },
        })),
        ensureBlockAudio: vi.fn(async () => ({
          blockId: 'block-1',
          state: 'unavailable',
          audioUrl: null,
          durationMs: null,
          modelId: 'gpt-4o-mini-tts',
          voice: 'alloy',
          fromCache: false,
          timings: [],
          failureMessage: 'Sona has no key for the voice service yet.',
        })),
        lookupWord: vi.fn(),
        explainGrammar: vi.fn(),
        addToDeck: vi.fn(),
        saveReadingProgress: vi.fn(async () => undefined),
        flushExposureLog: vi.fn(async () => ({ written: 0 })),
      },
    } as unknown as WindowSona

    render(<ReadingView contentItemId="item-1" onBack={vi.fn()} />)

    expect(await screen.findByText('Offline reading resume')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Normal' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Play' }))
    expect(await screen.findByText('Sona has no key for the voice service yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Normal' })).toHaveAttribute('aria-pressed', 'true')
  })
})