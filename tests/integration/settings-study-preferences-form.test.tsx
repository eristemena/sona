// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../apps/renderer/lib/use-theme-preference', () => ({
  useThemePreference: () => ({
    themePreference: 'system',
    resolvedTheme: 'dark',
    setThemePreference: vi.fn(async () => undefined),
  }),
}))

import { ThemeSettings } from '../../apps/renderer/components/settings/theme-settings'

const getStudyPreferences = vi.fn()
const saveStudyPreferences = vi.fn()
const saveReadingPreferences = vi.fn()
const validateVoiceKey = vi.fn()
const validateTextKey = vi.fn()
const previewVoice = vi.fn()
const clearAnnotationCache = vi.fn()
const completeKnownWordOnboarding = vi.fn()

class MockAudio {
  play = vi.fn(async () => undefined)
  pause = vi.fn()
}

beforeEach(() => {
  getStudyPreferences.mockResolvedValue({
    voiceKeyStatus: {
      configured: false,
      lastValidatedAt: null,
      lastValidationState: 'idle',
    },
    textKeyStatus: {
      configured: false,
      lastValidatedAt: null,
      lastValidationState: 'idle',
    },
    voiceName: 'Hyunsu',
    roundSize: 20,
    koreanLevel: 'topik-i-core',
    annotationCacheDays: 14,
    squares: true,
    keepPlaying: true,
  })
  saveReadingPreferences.mockImplementation(async (input) => ({ squares: true, keepPlaying: true, ...input }))
  saveStudyPreferences.mockResolvedValue({
    voiceKeyStatus: {
      configured: true,
      lastValidatedAt: null,
      lastValidationState: 'idle',
    },
    textKeyStatus: {
      configured: true,
      lastValidatedAt: null,
      lastValidationState: 'idle',
    },
    roundSize: 35,
    koreanLevel: 'topik-ii-core',
    annotationCacheDays: 10,
  })
  validateVoiceKey.mockResolvedValue({
    ok: true,
    checkedAt: Date.now(),
    message: 'The voice service is ready.',
  })
  validateTextKey.mockResolvedValue({
    ok: true,
    checkedAt: Date.now(),
    message: 'The key for Claude works.',
  })
  previewVoice.mockResolvedValue({
    ok: true,
    message: 'Previewing Hyunsu.',
    audioDataUrl: 'data:audio/mpeg;base64,AQID',
  })
  clearAnnotationCache.mockResolvedValue({ removedEntries: 4 })
  completeKnownWordOnboarding.mockResolvedValue({ insertedCount: 18, onboardingCompletedAt: Date.now() })

  window.sona = {
    settings: {
      getStudyPreferences,
      saveStudyPreferences,
      saveReadingPreferences,
      validateVoiceKey,
      validateTextKey,
      previewVoice,
      clearAnnotationCache,
    },
    review: {
      completeKnownWordOnboarding,
    },
  } as typeof window.sona

  vi.stubGlobal('Audio', MockAudio)
})

afterEach(() => {
  cleanup()
  delete (window as Partial<Window>).sona
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('study preferences form', () => {
  it('loads the snapshot and saves updated settings immediately', async () => {
    const user = userEvent.setup()

    render(<ThemeSettings />)

    await waitFor(() => {
      expect(getStudyPreferences).toHaveBeenCalledTimes(1)
    })

    // One voice, so there is nothing to choose.
    expect(screen.getByText('Hyunsu, a Korean man')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /alloy|nova/i })).toBeNull()

    const goalInput = screen.getByLabelText('First cards on Today')
    await user.clear(goalInput)
    await user.type(goalInput, '35')

    await user.click(screen.getByRole('radio', { name: 'TOPIK 2' }))

    expect(screen.queryByText(/LLM calls/i)).toBeNull()

    // No field for a key, only whether it is set.
    expect(screen.queryByPlaceholderText(/sk-/)).toBeNull()
    expect(screen.getAllByText('The key is not set.')).toHaveLength(2)

    await waitFor(() => {
      expect(saveStudyPreferences).toHaveBeenCalledWith({
        roundSize: 35,
        koreanLevel: 'topik-ii-core',
        annotationCacheDays: 14,
      })
    })
  })

  it('saves the two choices of the reading page, each by itself', async () => {
    const user = userEvent.setup()
    render(<ThemeSettings />)

    const squares = await screen.findByRole('switch', { name: 'Squares in lessons' })
    const stops = screen.getByRole('radio', { name: 'Stop' })
    expect(screen.getByRole('radio', { name: 'Go on' })).toBeChecked()
    expect(squares).toBeChecked()
    await user.click(squares)
    expect(saveReadingPreferences).toHaveBeenLastCalledWith({ squares: false })
    expect(squares).not.toBeChecked()
    await user.click(stops)
    expect(saveReadingPreferences).toHaveBeenLastCalledWith({ keepPlaying: false })
    expect(squares).not.toBeChecked()
    expect(saveStudyPreferences).not.toHaveBeenCalled()

    // Not saved, so the choice goes back.
    saveReadingPreferences.mockRejectedValueOnce(new Error('No connection.'))
    await user.click(screen.getByRole('radio', { name: 'Repeat' }))
    expect(await screen.findByText('This change was not saved.')).toBeInTheDocument()
    expect(stops).toBeChecked()
  })

  it('runs inline key tests and voice preview actions', async () => {
    const isSet = { configured: true, lastValidatedAt: null, lastValidationState: 'idle' }
    getStudyPreferences.mockResolvedValue({
      voiceKeyStatus: isSet,
      textKeyStatus: isSet,
      voiceName: 'Hyunsu',
      roundSize: 20,
      koreanLevel: 'topik-i-core',
      annotationCacheDays: 14,
    })
    const user = userEvent.setup()

    render(<ThemeSettings />)

    await waitFor(() => {
      expect(getStudyPreferences).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getAllByRole('button', { name: /^Test / })[0])
    await user.click(screen.getAllByRole('button', { name: /^Test / })[1])
    await user.click(screen.getByRole('button', { name: 'Listen' }))

    await waitFor(() => {
      expect(validateVoiceKey).toHaveBeenCalledTimes(1)
      expect(validateTextKey).toHaveBeenCalledTimes(1)
      expect(previewVoice).toHaveBeenCalledTimes(1)
    })

    expect(await screen.findByText('The voice service is ready.')).toBeInTheDocument()
    expect(await screen.findByText('The key for Claude works.')).toBeInTheDocument()
    expect(await screen.findByText('Previewing Hyunsu.')).toBeInTheDocument()
  })
})