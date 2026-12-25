import type Database from 'better-sqlite3'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

interface ShellMigration {
  version: number
  name: string
  sql: string
}

const SUPPORTED_MIGRATION_PREFIXES = [
  "shell",
  "content_library",
  "sync_reading_audio",
  "daily_vocabulary_review",
  'home_dashboard',
] as const;

function resolveMigrationDirectory(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url))
  const candidateDirectories = [currentDir, path.resolve(currentDir, '../../../src/sqlite/migrations')]

  for (const candidate of candidateDirectories) {
    try {
      const files = readdirSync(candidate)
      if (files.some((file) => file.endsWith('.sql'))) {
        return candidate
      }
    } catch {
      // Try the next candidate.
    }
  }

  throw new Error('Unable to locate shell migration directory.')
}

function loadShellMigrations(prefixes: readonly string[]): ShellMigration[] {
  const migrationDirectory = resolveMigrationDirectory()

  return readdirSync(migrationDirectory)
    .filter(
      (fileName) =>
        fileName.endsWith(".sql") &&
        prefixes.some((prefix) =>
          fileName.includes(prefix),
        ),
    )
    .sort()
    .map((fileName) => {
      const version = Number(fileName.slice(0, 3));

      return {
        version,
        name: fileName.replace(/\.sql$/, ""),
        sql: readFileSync(path.join(migrationDirectory, fileName), "utf8"),
      };
    });
}

export interface MigrationOptions {
  /** Web data only. The desktop app must not run these on the desktop data. */
  web?: boolean
}

export function runShellMigrations(database: Database.Database, options: MigrationOptions = {}) {
  const prefixes = options.web
    ? [...SUPPORTED_MIGRATION_PREFIXES, 'web_audio']
    : SUPPORTED_MIGRATION_PREFIXES

  database.exec(
    `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL UNIQUE,
        checksum TEXT,
        applied_at TEXT NOT NULL
      );
    `,
  )

  const insertMigration = database.prepare(
    'INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)',
  )
  const appliedMigrationLookup = database.prepare<{ version: number }, { version: number }>(
    'SELECT version FROM schema_migrations WHERE version = @version',
  )

  for (const migration of loadShellMigrations(prefixes)) {
    if (appliedMigrationLookup.get({ version: migration.version })) {
      continue
    }

    const transaction = database.transaction(() => {
      database.exec(migration.sql)
      insertMigration.run(migration.version, migration.name, null, new Date().toISOString())
    })

    transaction()
  }
}