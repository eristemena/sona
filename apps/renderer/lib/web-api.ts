import type { WindowSona } from '@sona/domain/contracts/window-sona'
import { createShellBootstrapState, type ShellBootstrapState } from '@sona/domain/contracts/shell-bootstrap'
import { resolveThemePreference, type SystemTheme, type ThemePreferenceMode } from '@sona/domain/settings/theme-preference'

import { openLogin, reportLogin } from './unsaved-text'
import { reportVersion } from './version'

export const SERVER_UNREACHABLE_MESSAGE = 'Sona cannot reach the server. Check that it is running.'
export const NOT_READY_MESSAGE = 'Sona is not ready yet. Reload the page.'

/** An error whose message tells the learner the reason. */
class ExplainedError extends Error {
  /** `status` is null when the server did not answer. */
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message)
  }
}

/** The reason when the server gave one, otherwise what the screen says itself. */
export function explainError(error: unknown, fallback: string): string {
  return error instanceof ExplainedError ? error.message : fallback
}

/** The HTTP status, when the server gave a reason. */
export function errorStatus(error: unknown): number | null {
  return error instanceof ExplainedError ? error.status : null
}

interface CallOptions {
  /** Lets the request finish after the page is closed. */
  keepalive?: boolean
}

async function call<Result>(method: string, input?: unknown, options: CallOptions = {}): Promise<Result> {
  let response: Response
  try {
    response = await fetch(`/api/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input === undefined ? {} : { input }),
      keepalive: options.keepalive ?? false,
    })
  } catch {
    throw new ExplainedError(SERVER_UNREACHABLE_MESSAGE, null)
  }

  const body = (await response.json().catch(() => null)) as
    | { result?: unknown; error?: { message?: string } }
    | null

  if (response.ok || response.status === 401) {
    reportLogin(response.ok)
  }
  if (response.ok) {
    reportVersion(response.headers.get('x-sona-version'))
  }

  if (!response.ok || !body) {
    const message = body?.error?.message ?? 'Something went wrong in Sona.'
    throw [401, 404, 409, 424, 429].includes(response.status) ? new ExplainedError(message, response.status) : new Error(message)
  }

  return body.result as Result
}

function getSystemTheme(): SystemTheme {
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function resolveTheme(mode: ThemePreferenceMode) {
  const { themePreference, resolvedTheme } = resolveThemePreference({
    storedPreference: mode,
    systemTheme: getSystemTheme(),
  })
  return { themePreference, resolvedTheme }
}

/** The `window.sona` of a normal browser: the same contract, over HTTP. */
export function createWebSonaApi(): WindowSona {
  type Settings = WindowSona['settings']
  type Content = WindowSona['content']
  type Reading = WindowSona['reading']
  type Review = WindowSona['review']
  type Listener = Parameters<Settings['subscribeThemeChanges']>[0]

  const themeListeners = new Set<Listener>()
  const saves = new Set<Promise<unknown>>()
  const save = <Result>(method: string, input: unknown) => {
    const request: Promise<Result> = call<Result>(method, input, { keepalive: true }).finally(() => saves.delete(request))
    saves.add(request)
    return request
  }

  return {
    shell: {
      async getBootstrapState() {
        const state = await call<ShellBootstrapState>('shell/getBootstrapState')
        return createShellBootstrapState({ ...state, systemTheme: getSystemTheme() })
      },
      getHomeDashboard: (language) => call('shell/getHomeDashboard', { language }),
    },
    settings: {
      getThemePreference: () => call('settings/getThemePreference'),
      async setThemePreference(mode) {
        await call('settings/setThemePreference', mode)
        const update = resolveTheme(mode)
        themeListeners.forEach((listener) => listener(update))
        return update
      },
      getStudyPreferences: () => call('settings/getStudyPreferences'),
      saveStudyPreferences: (input) => call('settings/saveStudyPreferences', input),
      saveReadingPreferences: (input) => save('settings/saveReadingPreferences', input),
      setMeaningLanguage: (language) => save('settings/setMeaningLanguage', language),
      validateTextKey: () => call('settings/validateTextKey'),
      validateVoiceKey: () => call('settings/validateVoiceKey'),
      previewVoice: () => call('settings/previewVoice'),
      clearAnnotationCache: () => call('settings/clearAnnotationCache'),
      subscribeThemeChanges(listener) {
        const media = window.matchMedia('(prefers-color-scheme: light)')
        // Follow the computer only while the choice is "system".
        const onSystemChange = () => {
          void call<ThemePreferenceMode>('settings/getThemePreference')
            .then((mode) => listener(resolveTheme(mode)))
            .catch(() => undefined)
        }

        themeListeners.add(listener)
        media.addEventListener('change', onSystemChange)
        return () => {
          themeListeners.delete(listener)
          media.removeEventListener('change', onSystemChange)
        }
      },
    },
    content: {
      listLibraryItems: () => call<Awaited<ReturnType<Content['listLibraryItems']>>>('content/listLibraryItems'),
      listLines: (language) => call('content/listLines', { language }),
      getContentBlocks: (contentItemId) => call('content/getContentBlocks', contentItemId),
      importSrt: (input) => call('content/importSrt', input),
      createArticleFromPaste: (input) => call('content/createArticleFromPaste', input),
      createArticleFromUrl: (input) => call('content/createArticleFromUrl', input),
      generatePracticeSentences: (input) => call('content/generatePracticeSentences', input),
      getCardWords: (language) => call('content/getCardWords', { language }),
      startCardLesson: (input) => call('content/startCardLesson', input),
      getCardLesson: () => call('content/getCardLesson'),
      closeCardLesson: () => call('content/closeCardLesson'),
      deleteContent: (contentItemId) => call('content/deleteContent', contentItemId),
      setSong: (input) => call('content/setSong', input),
      updateContent: (input) => call('content/updateContent', input),
    },
    reading: {
      getReadingSession: (contentItemId, language) => call<Awaited<ReturnType<Reading['getReadingSession']>>>('reading/getReadingSession', { contentItemId, language }),
      ensureBlockAudio: (blockId, speed) => call('reading/ensureBlockAudio', { blockId, speed }),
      ensureWordAudio: (input) => call('reading/ensureWordAudio', input),
      ensureLineText: (blockId, language) => call('reading/ensureLineText', { blockId, language }),
      ensureBreakdown: (blockId, language, again) => call('reading/ensureBreakdown', { blockId, language, again }),
      lookupWord: (input) => call('reading/lookupWord', input),
      ensureWordType: (input) => call('reading/ensureWordType', input),
      explainGrammar: (input) => call('reading/explainGrammar', input),
      addToDeck: (input) => call('reading/addToDeck', input),
      getWordStudyStatus: (input) => call('reading/getWordStudyStatus', input),
      saveReadingProgress: (input) => save('reading/saveReadingProgress', input),
      flushExposureLog: (input) => save('reading/flushExposureLog', input),
    },
    review: {
      getQueue: (language, limit) => call<Awaited<ReturnType<Review['getQueue']>>>('review/getQueue', { limit, language }),
      ensureSentenceAudio: (input) => call('review/ensureSentenceAudio', input),
      submitRating: (input) => call('review/submitRating', input),
      undoRating: (input) => call('review/undoRating', input),
      endRound: (input) => save('review/endRound', input),
      updateCardDetails: (input) => call('review/updateCardDetails', input),
      getCardTexts: () => call('review/getCardTexts'),
      startCardTexts: (language) => call('review/startCardTexts', language),
      closeCardTexts: () => call('review/closeCardTexts'),
      getCardKinds: () => call('review/getCardKinds'),
      startCardKinds: () => call('review/startCardKinds'),
      closeCardKinds: () => call('review/closeCardKinds'),
      getKnownWordOnboardingStatus: () => call('review/getKnownWordOnboardingStatus'),
      completeKnownWordOnboarding: (input) => call('review/completeKnownWordOnboarding', input),
      markKnownWord: (input) => call('review/markKnownWord', input),
      clearKnownWord: (input) => call('review/clearKnownWord', input),
    },
    listen: {
      getRound: (input) => call('listen/getRound', input),
      ensureClip: (input) => call('listen/ensureClip', input),
      goTo: (input) => save('listen/goTo', input),
    },
    build: {
      getRound: (input) => call('build/getRound', input),
      nextPiece: (input) => call('build/nextPiece', input),
      check: (input) => call('build/check', input),
      goTo: (input) => save('build/goTo', input),
    },
    account: {
      async logOut() {
        // Lets the open lesson save its last changes while the login still works.
        window.dispatchEvent(new Event('pagehide'))
        await Promise.allSettled(saves)
        await call('logout')
        openLogin()
      },
    },
  }
}

/** A test can define `window.sona` first and keeps it. */
export function installWebSonaApi() {
  if (typeof window !== 'undefined' && typeof window.sona === 'undefined') {
    window.sona = createWebSonaApi()
  }
}
