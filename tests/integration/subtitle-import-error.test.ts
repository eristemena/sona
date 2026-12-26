import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { createSqliteConnection } from '../../packages/data/src/sqlite/connection.js'
import { SqliteContentLibraryRepository } from '../../packages/data/src/sqlite/content-library-repository.js'
import { runShellMigrations } from '../../packages/data/src/sqlite/migrations/run-migrations.js'
import { SrtImportService } from '../../packages/services/src/content/srt-import-service.js'
import { testContentActions } from '../setup/content-actions.js'

const tempDirectories: string[] = []

afterEach(() => {
  while (tempDirectories.length > 0) {
    rmSync(tempDirectories.pop()!, { force: true, recursive: true })
  }
})

describe('subtitle import error handling', () => {
  it('rejects malformed or non-Korean subtitle input without creating a partial item', async () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'sona-subtitle-error-'))
    tempDirectories.push(directory)
    const database = createSqliteConnection({ databasePath: path.join(directory, 'sona.db') })
    runShellMigrations(database)
    const repository = new SqliteContentLibraryRepository(database)
    const invalidSubtitlePath = path.join(directory, 'invalid.srt')
    writeFileSync(
      invalidSubtitlePath,
      ['1', '00:00:01,000 --> 00:00:02,000', 'Hello there', '', '2', '00:00:03,000 --> 00:00:04,000', 'Still no Korean'].join('\n'),
    )

    const actions = testContentActions({
      contentRepository: repository,
      srtImportService: new SrtImportService({ now: () => 1_713_600_000_000 }),
    })

    const result = await actions.importSrt({ fileName: path.basename(invalidSubtitlePath), fileContent: readFileSync(invalidSubtitlePath, 'utf8'), difficulty: 2 })
    expect(result).toEqual(
      expect.objectContaining({
        ok: false,
        reason: 'invalid-input',
      }),
    )
    expect(repository.listLibraryItems()).toEqual([])
  })
})
