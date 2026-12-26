// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ContentLibraryScreen } from '../../apps/renderer/components/library/content-library-screen.js'
import type { WindowSona } from '../../packages/domain/src/contracts/window-sona.js'
import { openAddress } from '../setup/address.js'

const SAMPLE_ITEMS = [
  {
    id: 'article-1',
    title: 'Seoul Food Column',
    sourceType: 'article',
    difficulty: 2,
    difficultyBadge: '중급',
    provenanceLabel: 'Article paste',
    provenanceDetail: 'Pasted from the learner clipboard on April 20.',
    createdAt: 3,
    blockCount: 2,
  },
  {
    id: 'subtitle-1',
    title: 'Drama Episode 1',
    sourceType: 'srt',
    difficulty: 1,
    difficultyBadge: '초급',
    provenanceLabel: 'Subtitle import',
    provenanceDetail: '/fixtures/drama-episode-1.srt',
    createdAt: 2,
    blockCount: 1,
  },
  {
    id: 'generated-1',
    title: 'Coffee Shop Practice',
    sourceType: 'generated',
    difficulty: 3,
    difficultyBadge: '고급',
    provenanceLabel: 'Generation request',
    provenanceDetail: 'Topic: ordering coffee · requested difficulty: 중급 · validated difficulty: 고급',
    createdAt: 1,
    blockCount: 2,
  },
] as const

describe('content library provenance labels', () => {
  beforeEach(() => {
    window.sona = {
      shell: { getBootstrapState: vi.fn() },
      settings: {
        getThemePreference: vi.fn(),
        setThemePreference: vi.fn(),
        subscribeThemeChanges: vi.fn(() => () => undefined),
      },
      content: {
        listLibraryItems: vi.fn(async () => [...SAMPLE_ITEMS]),
        getContentBlocks: vi.fn(async () => [
          {
            id: 'block-1',
            korean: '따뜻한 라테 한 잔 부탁드려요.',
            romanization: 'ttatteuthan rate han jan butakdeuryeoyo.',
            tokens: null,
            annotations: {},
            difficulty: 3,
            sourceType: 'generated',
            audioOffset: null,
            sentenceOrdinal: 1,
            createdAt: 1,
          },
        ]),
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

  it('shows the kind of lesson in its row, and where it comes from in Edit lesson', async () => {
    const user = userEvent.setup()

    openAddress('/library')
    render(<ContentLibraryScreen />)

    const results = await screen.findByRole('region', { name: 'Lessons' })
    await within(results).findByText('Seoul Food Column')
    expect(within(results).getByText(/^Article,/)).toHaveTextContent('Article, 중급')
    expect(within(results).getByText(/^Subtitle,/)).toHaveTextContent('Subtitle, 초급')
    expect(within(results).getByText(/^Generated,/)).toHaveTextContent('Generated, 고급')

    await user.click(within(results).getByRole('button', { name: 'More options for Coffee Shop Practice' }))
    await user.click(within(results).getByRole('menuitem', { name: 'Edit' }))

    const editor = await screen.findByRole('region', { name: 'Edit lesson' })
    expect(within(editor).getByText('Made by Sona. Topic: ordering coffee')).toBeInTheDocument()
    expect(within(editor).getByDisplayValue('따뜻한 라테 한 잔 부탁드려요.')).toBeInTheDocument()
  })
})
