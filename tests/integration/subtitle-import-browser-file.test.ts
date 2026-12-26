import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { createSqliteConnection } from '../../packages/data/src/sqlite/connection.js'
import { SqliteContentLibraryRepository } from '../../packages/data/src/sqlite/content-library-repository.js'
import { runShellMigrations } from '../../packages/data/src/sqlite/migrations/run-migrations.js'
import { SrtImportService } from '../../packages/services/src/content/srt-import-service.js'
import { testContentActions } from '../setup/content-actions.js'

describe('subtitle import from browser-selected file contents', () => {
  it('imports subtitle text without requiring a filesystem path', async () => {
    const database = createSqliteConnection({ databasePath: ':memory:' })
    runShellMigrations(database)
    const repository = new SqliteContentLibraryRepository(database)

    const actions = testContentActions({
      contentRepository: repository,
      srtImportService: new SrtImportService({
        now: () => 1_713_600_000_000,
        readFile: async () => {
          throw new Error('readFile should not be called for browser file imports')
        },
      }),
    })

    const fixturePath = path.join(process.cwd(), 'fixtures/corpus/sample-drama.srt')

    const result = await actions.importSrt({
      fileName: 'sample-drama.srt',
      fileContent: readFileSync(fixturePath, 'utf8'),
      difficulty: 1,
    })

    expect(result).toMatchObject({ ok: true })
    expect(repository.listLibraryItems()).toHaveLength(1)
  })
})
