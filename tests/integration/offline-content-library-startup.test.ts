import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { createSqliteConnection } from '../../packages/data/src/sqlite/connection.js'
import { runShellMigrations } from '../../packages/data/src/sqlite/migrations/run-migrations.js'
import { SqliteSettingsRepository } from '../../packages/data/src/sqlite/settings-repository.js'
import {
  buildContentBlockId,
  buildContentItemId,
  normalizeSearchText,
  toDifficultyBadge,
} from "../../packages/domain/src/content/index.js";
import { THEME_PREFERENCE_SETTING_KEY } from '../../packages/domain/src/settings/theme-preference.js'
import { createTestServer } from '../setup/web-server.js'

const tempDirectories: string[] = []

afterEach(() => {
  while (tempDirectories.length > 0) {
    rmSync(tempDirectories.pop()!, { force: true, recursive: true })
  }
})

function createDatabasePath(prefix: string) {
  const directory = mkdtempSync(path.join(tmpdir(), prefix))
  tempDirectories.push(directory)
  return path.join(directory, 'sona.db')
}

describe('offline content-library startup', () => {
  it('preserves existing shell settings while migrating in the content-library schema', () => {
    const databasePath = createDatabasePath('sona-offline-library-migration-')
    const legacyDatabase = createSqliteConnection({ databasePath })

    legacyDatabase.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL UNIQUE,
        checksum TEXT,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `)

    legacyDatabase
      .prepare('INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)')
      .run(1, '001_shell_v1', null, new Date('2026-04-18T12:00:00.000Z').toISOString())
    legacyDatabase
      .prepare('INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)')
      .run(THEME_PREFERENCE_SETTING_KEY, JSON.stringify({ mode: 'dark' }), new Date('2026-04-18T12:00:00.000Z').toISOString())
    legacyDatabase.close()

    const migratedDatabase = createSqliteConnection({ databasePath })
    runShellMigrations(migratedDatabase)
    const settingsRepository = new SqliteSettingsRepository(migratedDatabase)

    expect(settingsRepository.getThemePreferenceMode()).toBe('dark')

    const tables = migratedDatabase
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('annotations', 'block_audio_assets', 'content_library_items', 'content_blocks', 'content_source_records', 'exposure_log', 'generation_requests', 'reading_progress', 'review_cards', 'study_sessions') ORDER BY name",
      )
      .all() as Array<{ name: string }>;
    const appliedVersions = migratedDatabase
      .prepare('SELECT version FROM schema_migrations ORDER BY version ASC')
      .all() as Array<{ version: number }>

    expect(tables.map((row) => row.name)).toEqual([
      "annotations",
      "block_audio_assets",
      "content_blocks",
      "content_library_items",
      "content_source_records",
      "exposure_log",
      "generation_requests",
      "reading_progress",
      "review_cards",
      "study_sessions",
    ]);
    expect(appliedVersions.map((row) => row.version)).toEqual([1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);

    migratedDatabase.close()
  })

  it('answers for the menu, the theme and an empty library without the Internet', async () => {
    const server = await createTestServer()
    const ask = async (method: string, input?: unknown) => (await server.post(method, input)).json().result

    await server.post('settings/setThemePreference', 'light')
    const bootstrapState = await ask('shell/getBootstrapState')

    expect(bootstrapState).toMatchObject({
      appName: 'Sona',
      themePreference: 'light',
      resolvedTheme: 'light',
    })
    expect(bootstrapState.navigation.map((item: { label: string }) => item.label)).toEqual([
      'Today',
      'Library',
      'Review',
      'Settings',
    ])
    expect(await ask('content/listLibraryItems')).toEqual([])
    expect(await ask('content/getContentBlocks', 'missing-item')).toEqual([])

    await server.close()
  })

  it("opens the text of a lesson, and says that there is no audio without a voice key", async () => {
    const server = await createTestServer();
    const { contentRepository } = server.services;
    const createdAt = 1_714_150_000_000;
    const sourceLocator = "article://offline-reading-startup";
    const contentItemId = buildContentItemId({
      sourceType: "article",
      sourceLocator,
      createdAt,
    });
    const blockId = buildContentBlockId({
      sourceType: "article",
      sourceLocator,
      contentItemCreatedAt: createdAt,
      sentenceOrdinal: 1,
    });

    contentRepository.saveContent({
      item: {
        id: contentItemId,
        title: "Offline reading startup",
        sourceType: "article",
        difficulty: 2,
        difficultyLabel: toDifficultyBadge(2),
        provenanceLabel: "Article paste",
        sourceLocator,
        provenanceDetail: "Used for offline reading bootstrap validation.",
        searchText: normalizeSearchText(
          "Offline reading startup 오늘도 천천히 읽어요",
        ),
        duplicateCheckText: normalizeSearchText("오늘도 천천히 읽어요"),
        createdAt,
      },
      blocks: [
        {
          id: blockId,
          contentItemId,
          korean: "오늘도 천천히 읽어요",
          romanization: null,
          tokens: [
            { surface: "오늘도" },
            { surface: "천천히" },
            { surface: "읽어요" },
          ],
          annotations: {},
          difficulty: 2,
          sourceType: "article",
          audioOffset: null,
          sentenceOrdinal: 1,
          createdAt,
        },
      ],
      sourceRecord: {
        contentItemId,
        originMode: "article-paste",
        filePath: null,
        url: sourceLocator,
        sessionId: null,
        displaySource: "Article paste",
        requestedDifficulty: null,
        validatedDifficulty: null,
        capturedAt: createdAt,
      },
    });

    const snapshot = (await server.post("reading/getReadingSession", contentItemId)).json().result;
    const audioAsset = (await server.post("reading/ensureBlockAudio", { blockId, speed: "slow" })).json().result;

    expect(snapshot).toMatchObject({
      contentItemId,
      itemTitle: "Offline reading startup",
      blocks: [
        {
          id: blockId,
          korean: "오늘도 천천히 읽어요",
        },
      ],
      progress: {
        activeBlockId: null,
        playbackState: "idle",
        playbackRate: 1,
        currentTimeMs: 0,
        highlightedTokenIndex: null,
      },
    });
    expect(audioAsset).toMatchObject({
      blockId,
      state: "unavailable",
    });
    expect(audioAsset.failureMessage).toMatch(/still read the text/i);

    await server.close();
  });
})
