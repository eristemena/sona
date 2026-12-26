import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

describe('subtitle import flow', () => {
  it('imports a supported SRT file and warns before saving a duplicate', async () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'sona-subtitle-import-'))
    tempDirectories.push(directory)
    const database = createSqliteConnection({ databasePath: path.join(directory, 'sona.db') })
    runShellMigrations(database)
    const repository = new SqliteContentLibraryRepository(database)
    const sourcePath = path.join(directory, 'sample-drama.srt')
    const fixturePath = path.join(process.cwd(), 'fixtures/corpus/sample-drama.srt')
    writeFileSync(sourcePath, readFileSync(fixturePath, 'utf8'))

    const actions = testContentActions({
      contentRepository: repository,
      srtImportService: new SrtImportService({ now: () => 1_713_600_000_000 }),
    })

    const firstResult = await actions.importSrt({ fileName: 'sample-drama.srt', fileContent: readFileSync(sourcePath, 'utf8'), difficulty: 1 })
    expect(firstResult).toMatchObject({ ok: true })
    expect(repository.listLibraryItems()).toHaveLength(1)

    const blocks = repository.getContentBlocks((firstResult as { item: { id: string } }).item.id)
    expect(blocks).toHaveLength(3)
    expect(blocks.map((block) => block.audioOffset)).toEqual([1.2, 4.5, 8.1])

    const duplicateWarning = await actions.importSrt({ fileName: 'sample-drama.srt', fileContent: readFileSync(sourcePath, 'utf8'), difficulty: 1 })
    expect(duplicateWarning).toEqual(
      expect.objectContaining({
        ok: false,
        reason: 'duplicate-warning',
      }),
    )

    const confirmedDuplicate = await actions.importSrt({
      fileName: 'sample-drama.srt',
      fileContent: readFileSync(sourcePath, 'utf8'),
      difficulty: 1,
      confirmDuplicate: true,
    })

    expect(confirmedDuplicate).toMatchObject({ ok: true })
    expect(repository.listLibraryItems()).toHaveLength(2)
  })
})
