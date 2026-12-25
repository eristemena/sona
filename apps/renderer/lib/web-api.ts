import type { WindowSona } from '@sona/domain/contracts/window-sona'
import { createShellBootstrapState, type ShellBootstrapState } from '@sona/domain/contracts/shell-bootstrap'
import { resolveThemePreference, type SystemTheme, type ThemePreferenceMode } from '@sona/domain/settings/theme-preference'

export const SERVER_UNREACHABLE_MESSAGE = 'Sona cannot reach the server. Check that it is running.'

/** An error whose message tells the learner the reason. */
class ExplainedError extends Error {}

/** The reason when the server gave one, otherwise what the screen says itself. */
export function explainError(error: unknown, fallback: string): string {
  return error instanceof ExplainedError ? error.message : fallback
}

/** Sent when the server stops or starts answering. `detail` is true when it cannot be reached. */
export const SERVER_STATUS_EVENT = 'sona:server-status'

function reportServer(unreachable: boolean) {
  globalThis.window?.dispatchEvent?.(new CustomEvent(SERVER_STATUS_EVENT, { detail: unreachable }))
}

interface CallOptions {
  /** Lets the request finish after the page is closed. */
  keepalive?: boolean
}

/** The login page is outside the app, so everything on the screen is gone too. */
function openLogin() {
  globalThis.window?.location?.replace('/login')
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
    reportServer(true)
    throw new ExplainedError(SERVER_UNREACHABLE_MESSAGE)
  }

  reportServer(false)

  const body = (await response.json().catch(() => null)) as
    | { result?: unknown; error?: { message?: string } }
    | null

  if (response.status === 401) {
    openLogin()
  }

  if (!response.ok || !body) {
    const message = body?.error?.message ?? 'Something went wrong in Sona.'
    throw [401, 404, 409, 429].includes(response.status) ? new ExplainedError(message) : new Error(message)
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
      getHomeDashboard: () => call('shell/getHomeDashboard'),
    },
    settings: {
      getThemePreference: () => call('settings/getThemePreference'),
      async setThemePreference(mode) {
        await call('settings/setThemePreference', mode)
        const update = resolveTheme(mode)
        themeListeners.forEach((listener) => listener(update))
        return update
      },
      getOpenAiApiKeyStatus: () => call('settings/getOpenAiApiKeyStatus'),
      validateOpenAiKey: () => call('settings/validateOpenAiKey'),
      getReadingAudioMode: () => call('settings/getReadingAudioMode'),
      setReadingAudioMode: (mode) => call('settings/setReadingAudioMode', mode),
      getReadingAudioVoice: () => call('settings/getReadingAudioVoice'),
      setReadingAudioVoice: (voice) => call('settings/setReadingAudioVoice', voice),
      getStudyPreferences: () => call('settings/getStudyPreferences'),
      saveStudyPreferences: (input) => call('settings/saveStudyPreferences', input),
      validateOpenRouterKey: () => call('settings/validateOpenRouterKey'),
      previewTtsVoice: (input) => call('settings/previewTtsVoice', input),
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
      getContentBlocks: (contentItemId) => call('content/getContentBlocks', contentItemId),
      importSrt: (input) => call('content/importSrt', input),
      createArticleFromPaste: (input) => call('content/createArticleFromPaste', input),
      createArticleFromUrl: (input) => call('content/createArticleFromUrl', input),
      generatePracticeSentences: (input) => call('content/generatePracticeSentences', input),
      deleteContent: (contentItemId) => call('content/deleteContent', contentItemId),
      updateContent: (input) => call('content/updateContent', input),
    },
    reading: {
      getReadingSession: (contentItemId) => call<Awaited<ReturnType<Reading['getReadingSession']>>>('reading/getReadingSession', contentItemId),
      ensureBlockAudio: (blockId) => call('reading/ensureBlockAudio', blockId),
      lookupWord: (input) => call('reading/lookupWord', input),
      explainGrammar: (input) => call('reading/explainGrammar', input),
      addToDeck: (input) => call('reading/addToDeck', input),
      getWordStudyStatus: (input) => call('reading/getWordStudyStatus', input),
      saveReadingProgress: (input) => save('reading/saveReadingProgress', input),
      flushExposureLog: (input) => save('reading/flushExposureLog', input),
    },
    review: {
      getQueue: (limit) => call<Awaited<ReturnType<Review['getQueue']>>>('review/getQueue', limit),
      ensureSentenceAudio: (input) => call('review/ensureSentenceAudio', input),
      submitRating: (input) => call('review/submitRating', input),
      updateCardDetails: (input) => call('review/updateCardDetails', input),
      getKnownWordOnboardingStatus: () => call('review/getKnownWordOnboardingStatus'),
      completeKnownWordOnboarding: (input) => call('review/completeKnownWordOnboarding', input),
      markKnownWord: (input) => call('review/markKnownWord', input),
      clearKnownWord: (input) => call('review/clearKnownWord', input),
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

/** Electron's preload defines `window.sona` first and keeps it. */
export function installWebSonaApi() {
  if (typeof window !== 'undefined' && typeof window.sona === 'undefined') {
    window.sona = createWebSonaApi()

    // "Back" after a log out can show the old page from the browser's memory.
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        void call('settings/getThemePreference').catch(() => undefined)
      }
    })
  }
}
