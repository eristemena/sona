import type { FastifyInstance } from "fastify";

import type {
  CreateArticleFromPasteInput,
  CreateArticleFromUrlInput,
  GeneratePracticeSentencesInput,
  ImportSrtInput,
  UpdateContentInput,
} from "@sona/domain/contracts/content-library";
import type { SonaServices } from "@sona/services/create-services";

import {
  boolean,
  id,
  integer,
  list,
  object,
  oneOf,
  rpc,
  text,
} from "./rpc.js";

const difficulty = oneOf(1, 2, 3);
const title = text(500);

export function registerContentRoutes(
  app: FastifyInstance,
  { contentRepository, contentActions }: SonaServices,
) {
  rpc(app, "content/listLibraryItems", null, () =>
    contentRepository.listLibraryItems(),
  );
  rpc<string>(app, "content/getContentBlocks", id, (contentItemId) =>
    contentRepository.getContentBlocks(contentItemId),
  );
  rpc<ImportSrtInput>(
    app,
    "content/importSrt",
    object(
      {
        fileName: text(500),
        fileContent: text(1_500_000),
        title,
        difficulty,
        confirmDuplicate: boolean,
      },
      ["title", "confirmDuplicate"],
    ),
    (input) => contentActions.importSrt(input),
  );
  rpc<CreateArticleFromPasteInput>(
    app,
    "content/createArticleFromPaste",
    object(
      { title, text: text(500_000), difficulty, confirmDuplicate: boolean },
      ["title", "confirmDuplicate"],
    ),
    (input) => contentActions.createArticleFromPaste(input),
  );
  rpc<CreateArticleFromUrlInput>(
    app,
    "content/createArticleFromUrl",
    object(
      { url: text(2_000), title, difficulty, confirmDuplicate: boolean },
      ["title", "confirmDuplicate"],
    ),
    (input) => contentActions.createArticleFromUrl(input),
  );
  rpc<GeneratePracticeSentencesInput>(
    app,
    "content/generatePracticeSentences",
    object(
      {
        topic: text(1_000),
        title,
        sentenceCount: integer,
        difficulty,
        confirmDuplicate: boolean,
      },
      ["title", "confirmDuplicate"],
    ),
    (input) => contentActions.generatePracticeSentences(input),
  );
  rpc<string>(app, "content/deleteContent", id, (contentItemId) =>
    contentActions.deleteContent(contentItemId),
  );
  rpc<UpdateContentInput>(
    app,
    "content/updateContent",
    object(
      {
        contentItemId: id,
        title,
        difficulty,
        acknowledgeReviewCardDeletion: boolean,
        blockOps: list(
          {
            anyOf: [
              object({ op: oneOf("edit"), blockId: id, korean: text() }),
              object({
                op: oneOf("add"),
                korean: text(),
                insertAfterOrdinal: integer,
              }),
              object({ op: oneOf("delete"), blockId: id }),
            ],
          },
          5_000,
        ),
        expected: object({
          title: text(),
          difficulty,
          sentences: list(text(500_000), 50_000),
        }),
      },
      ["title", "difficulty", "acknowledgeReviewCardDeletion", "expected"],
    ),
    (input) => contentActions.updateContent(input),
  );
}
