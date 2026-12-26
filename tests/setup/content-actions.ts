import { TEXT_MODEL } from '../../packages/domain/src/content/index.js'
import { ArticleContentService } from '../../packages/services/src/content/article-content-service.js'
import { createContentActions } from '../../packages/services/src/content/content-actions.js'
import { GeneratedContentService } from '../../packages/services/src/content/generated-content-service.js'
import { SrtImportService } from '../../packages/services/src/content/srt-import-service.js'
import { Claude } from '../../packages/services/src/providers/claude.js'
import { ClaudeText } from '../../packages/services/src/providers/claude-text.js'

type Options = Parameters<typeof createContentActions>[0]

/** What the server calls to add a lesson. Without a Claude key, if the test gives no other service. */
export const testContentActions = (options: Pick<Options, 'contentRepository'> & Partial<Options>) =>
  createContentActions({
    articleContentService: new ArticleContentService(),
    generatedContentService: new GeneratedContentService(new ClaudeText(new Claude({ getKey: () => null }), TEXT_MODEL)),
    srtImportService: new SrtImportService(),
    ...options,
  })
