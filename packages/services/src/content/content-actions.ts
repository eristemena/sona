import type { SqliteContentLibraryRepository } from "@sona/data/sqlite/content-library-repository";
import type {
  CreateArticleFromPasteInput,
  CreateArticleFromUrlInput,
  DeleteContentResult,
  GeneratePracticeSentencesInput,
  ImportSrtInput,
  SaveContentResult,
  SetSongInput,
  UpdateContentInput,
  UpdateContentResult,
} from "@sona/domain/contracts/content-library";

import type { ArticleContentService } from "./article-content-service.js";
import {
  GeneratedContentValidationRejectedError,
  type GeneratedContentService,
} from "./generated-content-service.js";
import type { SrtImportService } from "./srt-import-service.js";
import { PaidLimitError } from "../limits/paid-limit.js";
import { ClaudeError } from "../providers/claude-error.js";

interface ContentActionsOptions {
  contentRepository: SqliteContentLibraryRepository;
  articleContentService: ArticleContentService;
  generatedContentService: GeneratedContentService;
  srtImportService: SrtImportService;
}

/** A delete that is refused, with the reason for the learner. */
export class ContentDeleteRefusedError extends Error {}
/** The same for a move into Songs, or out of it. */
export class SongRefusedError extends Error {}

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
        return invalid(error, "The subtitles were not added.");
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
        return invalid(error, "The text was not saved.");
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
          message: plainMessage(error, "Sona could not get this page."),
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
        if (
          error instanceof ClaudeError ||
          error instanceof PaidLimitError
        ) {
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

        return invalid(error, "The sentences were not made. Try again.");
      }
    },
    deleteContent(contentItemId: string): DeleteContentResult {
      if (contentRepository.getContentBlocks(contentItemId).length === 0) {
        throw new ContentDeleteRefusedError("This lesson was already deleted.");
      }

      try {
        return contentRepository.deleteContent(contentItemId);
      } catch (error) {
        const code = (error as { code?: unknown }).code;
        if (typeof code === "string" && code.startsWith("SQLITE_CONSTRAINT")) {
          throw new ContentDeleteRefusedError(
            "This lesson has review cards, so it cannot be deleted.",
          );
        }

        throw error;
      }
    },
    setSong(input: SetSongInput): void {
      if (!contentRepository.setSong(input)) {
        throw new SongRefusedError(
          contentRepository.getContentBlocks(input.contentItemId).length === 0
            ? "This lesson was already deleted."
            : "A lesson that Sona made cannot be a song.",
        );
      }
    },
    updateContent(input: UpdateContentInput): UpdateContentResult {
      try {
        return contentRepository.updateContent(input);
      } catch (error) {
        return invalid(error, "Your changes were not saved.");
      }
    },
  };
}
