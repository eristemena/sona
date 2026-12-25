import { ipcMain } from 'electron'

import { CONTENT_CHANNELS } from '@sona/domain/contracts/content-library'

import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'

import { ArticleContentService } from '@sona/services/content/article-content-service'
import { GeneratedContentService } from '@sona/services/content/generated-content-service'
import { createContentActions } from '@sona/services/content/content-actions'
import { SrtImportService } from '@sona/services/content/srt-import-service'

interface ContentElectronRuntime {
  ipcMain: {
    handle: (channel: string, listener: (...args: any[]) => unknown) => void
  }
}

interface RegisterContentHandlersOptions {
  contentRepository: SqliteContentLibraryRepository
  articleContentService?: ArticleContentService
  generatedContentService?: GeneratedContentService
  srtImportService?: SrtImportService
}

export function registerContentHandlers(
  options: RegisterContentHandlersOptions,
  runtime: ContentElectronRuntime = { ipcMain },
) {
  const articleContentService = options.articleContentService ?? new ArticleContentService()
  const generatedContentService = options.generatedContentService ?? new GeneratedContentService()
  const srtImportService = options.srtImportService ?? new SrtImportService()

  runtime.ipcMain.handle(CONTENT_CHANNELS.listLibraryItems, () => {
    return options.contentRepository.listLibraryItems();
  });

  runtime.ipcMain.handle(CONTENT_CHANNELS.getContentBlocks, (_event, contentItemId: string) => {
    return options.contentRepository.getContentBlocks(contentItemId)
  })

  const actions = createContentActions({
    contentRepository: options.contentRepository,
    articleContentService,
    generatedContentService,
    srtImportService,
  })

  runtime.ipcMain.handle(CONTENT_CHANNELS.importSrt, (_event, input) => actions.importSrt(input))
  runtime.ipcMain.handle(CONTENT_CHANNELS.createArticleFromPaste, (_event, input) => actions.createArticleFromPaste(input))
  runtime.ipcMain.handle(CONTENT_CHANNELS.createArticleFromUrl, (_event, input) => actions.createArticleFromUrl(input))
  runtime.ipcMain.handle(CONTENT_CHANNELS.generatePracticeSentences, (_event, input) => actions.generatePracticeSentences(input))

  runtime.ipcMain.handle(CONTENT_CHANNELS.deleteContent, (_event, contentItemId: string) => {
    return options.contentRepository.deleteContent(contentItemId)
  })

  runtime.ipcMain.handle(CONTENT_CHANNELS.updateContent, (_event, input) => actions.updateContent(input))
}
