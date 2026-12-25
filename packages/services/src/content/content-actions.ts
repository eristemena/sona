import type { SqliteContentLibraryRepository } from "@sona/data/sqlite/content-library-repository";
import type {
  CreateArticleFromPasteInput,
  CreateArticleFromUrlInput,
  GeneratePracticeSentencesInput,
  ImportSrtInput,
  SaveContentResult,
  UpdateContentInput,
  UpdateContentResult,
} from "@sona/domain/contracts/content-library";

import type { ArticleContentService } from "./article-content-service.js";
import {
  GeneratedContentProviderUnavailableError,
  GeneratedContentValidationRejectedError,
  type GeneratedContentService,
} from "./generated-content-service.js";
import type { SrtImportService } from "./srt-import-service.js";

interface ContentActionsOptions {
  contentRepository: SqliteContentLibraryRepository;
  articleContentService: ArticleContentService;
  generatedContentService: GeneratedContentService;
  srtImportService: SrtImportService;
}

/** Turns an error into a message for the learner. Database details stay out. */
function plainMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) {
    return fallback;
  }

  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? fallback : error.message;
}

export function createContentActions({
  contentRepository,
  articleContentService,
  generatedContentService,
  srtImportService,
}: ContentActionsOptions) {
  const invalid = (error: unknown, fallback: string) => ({
    ok: false as const,
    reason: "invalid-input" as const,
    message: plainMessage(error, fallback),
  });

  return {
    async importSrt(input: ImportSrtInput): Promise<SaveContentResult> {
      try {
        const draft = await srtImportService.importFromFile(input);
        return contentRepository.saveContent(draft);
      } catch (error) {
        return invalid(error, "Subtitle import failed.");
      }
    },
    createArticleFromPaste(
      input: CreateArticleFromPasteInput,
    ): SaveContentResult {
      try {
        return contentRepository.saveContent(
          articleContentService.createFromPaste(input),
        );
      } catch (error) {
        return invalid(error, "Article paste failed.");
      }
    },
    async createArticleFromUrl(
      input: CreateArticleFromUrlInput,
    ): Promise<SaveContentResult> {
      try {
        const draft = await articleContentService.createFromUrl(input);
        return contentRepository.saveContent(draft);
      } catch (error) {
        return {
          ok: false,
          reason: "scrape-failed",
          message: plainMessage(error, "Article scrape failed."),
        };
      }
    },
    async generatePracticeSentences(
      input: GeneratePracticeSentencesInput,
    ): Promise<SaveContentResult> {
      try {
        const draft = await generatedContentService.createFromTopic(input);
        return contentRepository.saveContent(draft);
      } catch (error) {
        if (error instanceof GeneratedContentProviderUnavailableError) {
          return {
            ok: false,
            reason: "provider-unavailable",
            message: error.message,
          };
        }

        if (error instanceof GeneratedContentValidationRejectedError) {
          return {
            ok: false,
            reason: "validation-rejected",
            message: error.message,
          };
        }

        return invalid(error, "Generated content could not be created.");
      }
    },
    updateContent(input: UpdateContentInput): UpdateContentResult {
      try {
        return contentRepository.updateContent(input);
      } catch (error) {
        return invalid(error, "Content update failed.");
      }
    },
  };
}
