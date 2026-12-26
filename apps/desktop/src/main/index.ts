import { app, BrowserWindow, nativeTheme } from 'electron'
import path from 'node:path'

import { createSqliteConnection } from '@sona/data/sqlite/connection'
import { runShellMigrations } from '@sona/data/sqlite/migrations/run-migrations'
import { createServices } from '@sona/services/create-services'

import { createMainWindow } from './create-main-window.js'
import { registerContentHandlers } from "./ipc/content-handlers.js";
import { registerReadingHandlers } from "./ipc/reading-handlers.js";
import { registerReviewHandlers } from "./ipc/review-handlers.js";
import { registerSettingsHandlers } from './ipc/settings-handlers.js'
import { registerShellHandlers } from './ipc/shell-handlers.js'
import { registerNativeThemeEvents } from './theme/native-theme-events.js'

let mainWindow: BrowserWindow | null = null

async function bootstrapDesktopShell() {
  const databasePath = path.join(app.getPath('userData'), 'sona.db')
  const database = createSqliteConnection({ databasePath })

  runShellMigrations(database)

  const {
    settingsRepository,
    contentRepository,
    articleContentService,
    cardLessonService,
    srtImportService,
    generatedContentService,
    textSettingsService,
    voiceSettingsService,
    audioCacheService,
    readingProgressService,
    readingSessionService,
    reviewAudioService,
    dailyReviewService,
    knownWordService,
    knownWordOnboardingService,
    lineEnglishService,
  } = createServices({
    database,
    audioDirectory: path.join(app.getPath("userData"), "audio-cache"),
  });
  const themePreference = settingsRepository.getThemePreferenceMode()
  nativeTheme.themeSource = themePreference

  registerShellHandlers({ dailyReviewService, settingsRepository })
  registerSettingsHandlers({
    clearAnnotationCache: () => contentRepository.clearAnnotationCache(),
    settingsRepository,
    windows: () => BrowserWindow.getAllWindows(),
    textSettingsService,
    voiceSettingsService,
  });
  registerContentHandlers({
    articleContentService,
    cardLessonService,
    contentRepository,
    generatedContentService,
    srtImportService,
  });
  registerReadingHandlers({
    readingSessionService,
    readingProgressService,
    audioCacheService,
    lineEnglishService,
  });
  registerReviewHandlers({
    dailyReviewService,
    knownWordService,
    knownWordOnboardingService,
    reviewAudioService,
  });
  registerNativeThemeEvents({ settingsRepository, windows: () => BrowserWindow.getAllWindows() })

  mainWindow = createMainWindow()
}

app.whenReady().then(async () => {
  await bootstrapDesktopShell()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})