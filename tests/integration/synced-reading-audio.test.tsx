// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ReadingView } from '../../apps/renderer/components/reading/reading-view.js'
import type { WindowSona } from '../../packages/domain/src/contracts/window-sona.js'
import { findPlay, pretendMedia } from '../setup/media.js'

function installReadingWindowSona() {
  const saveReadingProgress = vi.fn(async () => undefined)

  window.sona = {
    shell: { getBootstrapState: vi.fn() },
    settings: {
      getThemePreference: vi.fn(),
      setThemePreference: vi.fn(),
      subscribeThemeChanges: vi.fn(() => () => undefined),
      saveReadingPreferences: vi.fn(async () => undefined),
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
        itemTitle: 'Greeting practice',
        provenanceLabel: 'Article paste',
        provenanceDetail: 'Used for playback control validation.',
        squares: true,
        keepPlaying: true,
        speed: 'slow',
        blocks: [
          {
            id: 'block-1',
            contentItemId: 'item-1',
            korean: '안녕하세요 여러분 오늘',
            romanization: 'annyeonghaseyo yeoreobun oneul',
            audioOffset: null,
            sentenceOrdinal: 1,
            tokens: [
              { index: 0, surface: '안녕하세요' },
              { index: 1, surface: '여러분' },
              { index: 2, surface: '오늘' },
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
        state: 'ready',
        audioUrl: '/tmp/greeting-practice.mp3',
        durationMs: 1800,
        modelId: 'gpt-4o-mini-tts',
        voice: 'alloy',
        fromCache: false,
        timings: [
          { tokenIndex: 0, surface: '안녕하세요', startMs: 0, endMs: 600 },
          { tokenIndex: 1, surface: '여러분', startMs: 600, endMs: 1200 },
          { tokenIndex: 2, surface: '오늘', startMs: 1200, endMs: 1800 },
        ],
      })),
      lookupWord: vi.fn(),
      explainGrammar: vi.fn(),
      addToDeck: vi.fn(),
      saveReadingProgress,
      flushExposureLog: vi.fn(async () => ({ written: 0 })),
    },
  } as unknown as WindowSona

  return { saveReadingProgress }
}

describe('synced reading audio integration', () => {
  let media: ReturnType<typeof pretendMedia>

  beforeEach(() => {
    media = pretendMedia()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    cleanup()
  })

  it('supports play, pause, repeat and speed changes while keeping word highlighting in sync', async () => {
    const user = userEvent.setup()
    const { saveReadingProgress } = installReadingWindowSona()
    const { container } = render(<ReadingView contentItemId="item-1" onBack={vi.fn()} />)

    expect(await screen.findByRole('button', { name: '안녕하세요' })).toBeInTheDocument()

    const playButton = screen.getByRole('button', { name: 'Play' })
    const audio = container.querySelector('audio')
    if (!audio) {
      throw new Error('Expected the reading audio element to render.')
    }

    await user.click(playButton)
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeInTheDocument()

    audio.currentTime = 0.2
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '안녕하세요' })).toHaveAttribute('data-highlighted', 'true')
    })

    await user.click(screen.getByRole('button', { name: 'Normal' }))
    expect(screen.getByRole('button', { name: 'Normal' })).toHaveAttribute('aria-pressed', 'true')
    expect(audio.currentTime).toBe(0)
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeInTheDocument()

    audio.currentTime = 1.3
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '오늘' })).toHaveAttribute('data-highlighted', 'true')
    })

    await user.click(screen.getByRole('button', { name: 'Pause' }))
    expect(saveReadingProgress).toHaveBeenLastCalledWith({
      contentItemId: 'item-1',
      activeBlockId: 'block-1',
      playbackState: 'paused',
      playbackRate: 1,
      currentTimeMs: 1300,
      highlightedTokenIndex: 2,
    })

    await user.click(screen.getByRole('button', { name: 'Previous sentence' }))
    await user.click(screen.getByRole('button', { name: 'Play' }))
    expect(audio.currentTime).toBe(0)
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
  })

  it('does not play the clip of the sentence before while the clip of the new sentence is made', async () => {
    const user = userEvent.setup()
    installReadingWindowSona()
    const { reading } = window.sona
    const first = await reading.getReadingSession('item-1')
    const clip = await reading.ensureBlockAudio('block-1', 'slow')
    const second = {
      ...first.blocks[0]!,
      id: 'block-2',
      korean: '날씨가 좋아요',
      sentenceOrdinal: 2,
      tokens: [
        { index: 0, surface: '날씨가' },
        { index: 1, surface: '좋아요' },
      ],
    }
    let finish: (asset: typeof clip) => void = () => undefined
    vi.mocked(reading.getReadingSession).mockResolvedValue({ ...first, blocks: [...first.blocks, second] })
    vi.mocked(reading.ensureBlockAudio).mockImplementation(async (blockId) =>
      blockId === 'block-1' ? clip : new Promise((resolve) => { finish = resolve }),
    )

    const { container } = render(<ReadingView contentItemId="item-1" onBack={vi.fn()} />)
    await user.click(await findPlay())
    const audio = container.querySelector('audio')!
    await waitFor(() => expect(audio).toHaveAttribute('src', '/tmp/greeting-practice.mp3'))
    media.play.mockClear()

    await user.click(screen.getByRole('button', { name: 'Next sentence' }))
    expect(media.pause).toHaveBeenCalled()
    expect(media.play).not.toHaveBeenCalled()
    expect(document.querySelector('[data-highlighted]')).toBeNull()

    finish({ ...clip, blockId: 'block-2', audioUrl: '/tmp/weather.mp3' })
    await waitFor(() => expect(audio).toHaveAttribute('src', '/tmp/weather.mp3'))
    expect(media.play).toHaveBeenCalledTimes(1)
  })
})
