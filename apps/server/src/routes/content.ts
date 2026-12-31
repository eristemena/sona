import type { FastifyInstance } from "fastify";

import type {
  CreateArticleFromPasteInput,
  CreateArticleFromUrlInput,
  GeneratePracticeSentencesInput,
  ImportSrtInput,
  SetSongInput,
  StartCardLessonInput,
  UpdateContentInput,
} from "@sona/domain/contracts/content-library";
import { FEWEST_CARD_WORDS, MOST_CARD_WORDS } from "@sona/domain/content/card-lesson";
import type { SonaServices } from "@sona/services/create-services";

import {
  boolean,
  id,
  integer,
  list,
  meaningLanguage,
  object,
  oneOf,
  rpc,
  rpcWithLanguage,
  text,
} from "./rpc.js";

const difficulty = oneOf(1, 2, 3);
const title = text(500);

export function registerContentRoutes(
  app: FastifyInstance,
  { cardLessonService, contentRepository, contentActions }: SonaServices,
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
      { title, text: text(500_000), difficulty, confirmDuplicate: boolean, isSong: boolean },
      ["title", "confirmDuplicate", "isSong"],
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
  rpcWithLanguage(app, "content/getCardWords", (language) => cardLessonService.getCardWords(language));
  rpc<StartCardLessonInput>(
    app,
    "content/startCardLesson",
    object(
      { reviewCardIds: { ...list(id, MOST_CARD_WORDS), minItems: FEWEST_CARD_WORDS }, language: meaningLanguage },
      ["language"],
    ),
    ({ language, reviewCardIds }) => cardLessonService.start(reviewCardIds, language),
  );
  rpc(app, "content/getCardLesson", null, () => cardLessonService.getState());
  rpc(app, "content/closeCardLesson", null, () => cardLessonService.close());
  rpc<string>(app, "content/deleteContent", id, (contentItemId) =>
    contentActions.deleteContent(contentItemId),
  );
  rpc<SetSongInput>(app, "content/setSong", object({ contentItemId: id, isSong: boolean }), (input) =>
    contentActions.setSong(input),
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
              object(
                {
                  op: oneOf("add"),
                  korean: text(),
                  insertAfterOrdinal: integer,
                  startsParagraph: boolean,
                },
                ["startsParagraph"],
              ),
              object({ op: oneOf("delete"), blockId: id }),
            ],
          },
          5_000,
        ),
        lines: list(object({ korean: text(500_000), startsParagraph: boolean }, ["startsParagraph"]), 50_000),
        paragraphStarts: list(id, 50_000),
        expected: object(
          {
            title: text(),
            difficulty,
            sentences: list(text(500_000), 50_000),
            paragraphStarts: list(id, 50_000),
          },
          ["paragraphStarts"],
        ),
      },
      ["title", "difficulty", "acknowledgeReviewCardDeletion", "lines", "paragraphStarts", "expected"],
    ),
    (input) => contentActions.updateContent(input),
  );
}
