import {
  addWrittenWordType,
  assertGenerationTopic,
  BREAKDOWN_ANSWER,
  buildBreakdownSystemPrompt,
  buildBreakdownUserPrompt,
  buildCardCheckSystemPrompt,
  buildCardCheckUserPrompt,
  buildCardSentencesSystemPrompt,
  buildCardSentencesUserPrompt,
  buildCardTextsSystemPrompt,
  buildCardTextsUserPrompt,
  buildExerciseSystemPrompt,
  buildExerciseUserPrompt,
  buildGenerationSystemPrompt,
  buildGenerationUserPrompt,
  buildKindsSystemPrompt,
  buildKindsUserPrompt,
  buildLineTextSystemPrompt,
  buildLineTextUserPrompt,
  buildValidationSystemPrompt,
  buildValidationUserPrompt,
  buildWordSystemPrompt,
  buildWordTypeSystemPrompt,
  buildWordTypeUserPrompt,
  buildWordUserPrompt,
  CARD_KIND_ANSWER,
  CARD_LESSON_DIFFICULTY,
  checkBreakdown,
  checkWrittenCards,
  checkWrittenKinds,
  checkWrittenLines,
  EXERCISE_ANSWER,
  findExerciseAnswers,
  isWrongLanguage,
  LINE_FIELDS,
  mostBreakdownTokens,
  mostExerciseTokens,
  normalizeDifficultyValidationResult,
  normalizeGeneratedSentences,
  WORD_TYPE_ANSWER,
  type BreakdownResult,
  type CardLessonRequest,
  type CardSentences,
  type CardTexts,
  type CardToName,
  type CardToWrite,
  type DifficultyValidationResult,
  type LineTextRequest,
  type LineToBreakDown,
  type LineToPrepare,
  type MeaningLanguage,
  type NamedCard,
  type RefusedSentences,
  type RequiredDifficultyLevel,
  type WrittenLine,
  type WrittenWordType,
} from "@sona/domain/content";
import type {
  ReadingAnnotationLookupRequest,
  ReadingAnnotationProviderAdapter,
  ReadingAnnotationResponse,
  ReadingGrammarExplanationRequest,
  ReadingWordTypeRequest,
} from "@sona/integrations/llm/provider-adapter";

import type { Claude } from "./claude.js";
import { ClaudeError } from "./claude-error.js";

const LESSON_TOKENS = 6_000;
const SHORT_ANSWER_TOKENS = 2_000;

const TEXT = { type: "string" };
const NUMBER = { type: "integer" };

/** What Claude says about the level of sentences. */
const LEVEL_ANSWER = {
  validationOutcome: { type: "string", enum: ["accepted", "relabeled", "rejected"] },
  validatedDifficulty: {
    anyOf: [{ type: "integer", enum: [1, 2, 3] }, { type: "null" }],
  },
  explanation: TEXT,
};

/** All text work of Sona, by one model. */
export class ClaudeText implements ReadingAnnotationProviderAdapter {
  readonly id = "claude";

  constructor(
    private readonly claude: Pick<Claude, "ask">,
    readonly modelId: string,
  ) {}

  async generateSentences(input: {
    topic: string;
    sentenceCount: number;
    difficulty: RequiredDifficultyLevel;
    signal?: AbortSignal | undefined;
  }): Promise<{ sentences: string[] }> {
    const { sentenceCount } = input;
    if (!Number.isInteger(sentenceCount) || sentenceCount < 5 || sentenceCount > 30) {
      throw new Error("Generated sentence count must be an integer between 5 and 30.");
    }
    const request = { ...input, topic: assertGenerationTopic(input.topic) };
    const isEnough = (sentences: string[]) => Math.abs(sentences.length - sentenceCount) <= 1;

    const sentences = await this.askSentences(request);
    if (isEnough(sentences)) {
      return { sentences };
    }

    // The form of the answer cannot ask for a number, so one more try.
    try {
      return { sentences: await this.askSentences(request) };
    } catch {
      return { sentences };
    }
  }

  async validateDifficulty(input: {
    topic: string;
    requestedDifficulty: RequiredDifficultyLevel;
    sentences: string[];
    signal?: AbortSignal | undefined;
  }): Promise<DifficultyValidationResult> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildValidationSystemPrompt(),
      user: buildValidationUserPrompt({
        topic: assertGenerationTopic(input.topic),
        requestedDifficulty: input.requestedDifficulty,
        sentences: normalizeGeneratedSentences(input.sentences),
      }),
      schema: objectOf(LEVEL_ANSWER),
      maxTokens: SHORT_ANSWER_TOKENS,
      signal: input.signal,
    });
    return readLevel(answer, input.requestedDifficulty);
  }

  /** New sentences with these card words. The links are what Claude says. Nothing is checked here. */
  /** `refused` are the sentences of the try before this one. */
  async writeCardSentences(
    request: CardLessonRequest,
    refused?: RefusedSentences | null,
    signal?: AbortSignal,
  ): Promise<CardSentences> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildCardSentencesSystemPrompt(request.words),
      user: buildCardSentencesUserPrompt(request, refused),
      schema: objectOf({
        sentences: listOf(objectOf({ korean: TEXT, words: listOf(objectOf({ cardWord: TEXT, inSentence: TEXT })) })),
      }),
      maxTokens: LESSON_TOKENS,
      signal,
    });

    const written = objectsIn(answer.sentences).flatMap(({ korean, words }) => {
      const [sentence] = normalizeGeneratedSentences([typeof korean === "string" ? korean : ""]);
      return sentence ? [{ sentence, words: objectsIn(words) }] : [];
    });
    if (written.length === 0) {
      throw new ClaudeError("failed");
    }

    return {
      sentences: written.map(({ sentence }) => sentence),
      links: written.flatMap(({ words }, sentenceIndex) =>
        words.map(({ cardWord, inSentence }) => ({
          sentenceIndex,
          // A number went wrong now and then: the right word, with the number of another card.
          wordIndex: request.words.findIndex(({ word }) => word === String(cardWord).trim()),
          inSentence: String(inSentence).trim(),
        })),
      ),
    };
  }

  /** The level of the sentences, and for each link whether it is really that card word. */
  async checkCardSentences(
    request: Pick<CardLessonRequest, "level" | "words">,
    written: CardSentences,
    signal?: AbortSignal,
  ): Promise<{ level: DifficultyValidationResult; isSameWord: boolean[] }> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildCardCheckSystemPrompt(request.words),
      user: buildCardCheckUserPrompt(request, written),
      schema: objectOf({
        ...LEVEL_ANSWER,
        words: listOf(objectOf({ number: NUMBER, isSameWord: { type: "boolean" } })),
      }),
      maxTokens: SHORT_ANSWER_TOKENS,
      signal,
    });

    const judged = objectsIn(answer.words);
    return {
      level: readLevel(answer, CARD_LESSON_DIFFICULTY),
      // A link without an answer is not good.
      isSameWord: written.links.map((_, index) => {
        const answers = judged.filter(({ number }) => number === index + 1);
        return answers.length > 0 && answers.every(({ isSameWord }) => isSameWord === true);
      }),
    };
  }

  /** The translation of the asked lines, in their order. Null for a line without a good answer. */
  async writeLineTexts(request: LineTextRequest, language: MeaningLanguage): Promise<Array<string | null>> {
    const field = LINE_FIELDS[language];
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildLineTextSystemPrompt(language),
      user: buildLineTextUserPrompt(request),
      schema: objectOf({ lines: listOf(objectOf({ number: NUMBER, firstWord: TEXT, [field]: TEXT })) }),
      maxTokens: LESSON_TOKENS,
    });

    const written: WrittenLine[] = objectsIn(answer.lines).map((line) => ({
      number: line.number,
      firstWord: line.firstWord,
      text: line[field],
    }));
    const lines = checkWrittenLines(request, written, language);
    if (lines.every((line) => line === null)) {
      throw new ClaudeError("failed");
    }
    return lines;
  }

  /** How the line is built. An answer with one mistake is never used. */
  async writeBreakdown(line: LineToBreakDown, language: MeaningLanguage): Promise<BreakdownResult> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildBreakdownSystemPrompt(language),
      user: buildBreakdownUserPrompt(line, language),
      schema: BREAKDOWN_ANSWER,
      maxTokens: mostBreakdownTokens(line.korean),
      keepSystem: true,
    });
    const result = checkBreakdown({ ...line, language }, answer);
    if ("failedCheck" in result) {
      throw new ClaudeError("failed", result.failedCheck, result.refusedFact);
    }
    return result;
  }

  /**
   * The exercises for these lines, in their order, as Claude said them. Who uses them checks them. Null for a line that is
   * missing in the answer.
   */
  async writeExercises(
    lines: LineToPrepare[],
    language: MeaningLanguage,
  ): Promise<Array<Record<string, unknown> | null>> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildExerciseSystemPrompt(language),
      user: buildExerciseUserPrompt(lines, language),
      schema: EXERCISE_ANSWER,
      maxTokens: mostExerciseTokens(lines),
    });
    const exercises = findExerciseAnswers(
      lines.map(({ korean }) => korean),
      answer,
    );
    if (exercises.every((one) => one === null)) {
      throw new ClaudeError("failed");
    }
    return exercises;
  }

  /** The texts of these cards, in their order. Null for a card without a good answer. */
  async writeCardTexts(cards: CardToWrite[], language: MeaningLanguage): Promise<Array<CardTexts | null>> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildCardTextsSystemPrompt(language),
      user: buildCardTextsUserPrompt(cards, language),
      schema: objectOf({
        cards: listOf(
          objectOf({
            number: NUMBER,
            word: TEXT,
            meaning: TEXT,
            pattern: TEXT,
            register: TEXT,
            explanation: TEXT,
            sentence: TEXT,
          }),
        ),
      }),
      maxTokens: LESSON_TOKENS,
    });

    const texts = checkWrittenCards(cards, objectsIn(answer.cards), language);
    if (texts.every((one) => one === null)) {
      throw new ClaudeError("failed");
    }
    return texts;
  }

  lookupWord(request: ReadingAnnotationLookupRequest): Promise<ReadingAnnotationResponse> {
    return this.explain(request, false);
  }

  explainGrammar(request: ReadingGrammarExplanationRequest): Promise<ReadingAnnotationResponse> {
    return this.explain(request, true);
  }

  /** The kind and the basic form for these cards, in their order. Null for a card without a good answer. */
  async writeCardKinds(cards: CardToName[]): Promise<Array<NamedCard | null>> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildKindsSystemPrompt(),
      user: buildKindsUserPrompt(cards),
      schema: objectOf({ cards: listOf(objectOf(CARD_KIND_ANSWER)) }),
      maxTokens: LESSON_TOKENS,
    });

    const named = checkWrittenKinds(cards, objectsIn(answer.cards));
    if (named.every((one) => one === null)) {
      throw new ClaudeError("failed");
    }
    return named;
  }

  /** As Claude said it. Who shows it checks it. */
  async writeWordType(request: ReadingWordTypeRequest): Promise<WrittenWordType> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildWordTypeSystemPrompt(request.language),
      user: buildWordTypeUserPrompt(request),
      schema: objectOf(WORD_TYPE_ANSWER),
      maxTokens: SHORT_ANSWER_TOKENS,
    });
    return readWordType(answer);
  }

  private async askSentences(input: {
    topic: string;
    sentenceCount: number;
    difficulty: RequiredDifficultyLevel;
    signal?: AbortSignal | undefined;
  }): Promise<string[]> {
    const { sentences } = await this.claude.ask({
      model: this.modelId,
      system: buildGenerationSystemPrompt(input),
      user: buildGenerationUserPrompt(input),
      schema: objectOf({ sentences: { type: "array", items: TEXT } }),
      maxTokens: LESSON_TOKENS,
      signal: input.signal,
    });

    const usable = Array.isArray(sentences)
      ? normalizeGeneratedSentences(sentences.filter((one) => typeof one === "string"))
      : [];
    if (usable.length === 0) {
      throw new ClaudeError("failed");
    }
    return usable;
  }

  private async explain(
    request: ReadingAnnotationLookupRequest,
    withGrammar: boolean,
  ): Promise<ReadingAnnotationResponse> {
    const { language } = request;
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildWordSystemPrompt(language),
      user: buildWordUserPrompt(request, withGrammar),
      schema: objectOf({
        surface: TEXT,
        meaning: TEXT,
        romanization: TEXT,
        pattern: TEXT,
        register: TEXT,
        sentence_translation: TEXT,
        ...(withGrammar && { grammarExplanation: TEXT }),
        ...WORD_TYPE_ANSWER,
      }),
      maxTokens: SHORT_ANSWER_TOKENS,
    });

    const read = (name: string) => {
      const value = answer[name];
      return typeof value === "string" ? value.trim() : "";
    };
    const saved = {
      canonicalForm: request.canonicalForm?.trim() || request.token,
      surface: read("surface") || request.token,
      meaning: read("meaning"),
      romanization: read("romanization"),
      pattern: read("pattern") || (language === "en" ? "Unknown pattern" : ""),
      register: read("register") || (language === "en" ? "Unknown register" : ""),
      sentenceTranslation: read("sentence_translation"),
      grammarExplanation: withGrammar ? read("grammarExplanation") : null,
    };
    // Without these it is no explanation, and it would stay saved for a month.
    if (!saved.meaning || !saved.sentenceTranslation || saved.grammarExplanation === "") {
      throw new ClaudeError("failed");
    }
    // English is not checked, as before Indonesian.
    const texts = [saved.meaning, saved.sentenceTranslation, saved.grammarExplanation];
    if (language !== "en" && texts.some((text) => text !== null && isWrongLanguage(text, language))) {
      throw new ClaudeError("failed");
    }
    return { ...saved, modelId: this.modelId, responseJson: addWrittenWordType(JSON.stringify(saved), readWordType(answer)) };
  }
}

/** A field that is missing counts as asked and not clear. */
const readWordType = ({ basicForm = "", basicMeaning = "", wordKind = "" }: Record<string, unknown>): WrittenWordType => ({
  wordKind,
  basicForm,
  basicMeaning,
});

/** Every field must be there, and nothing else. */
function objectOf(properties: Record<string, unknown>) {
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}

const listOf = (items: Record<string, unknown>) => ({ type: "array", items });

const objectsIn = (value: unknown): Array<Record<string, unknown>> =>
  Array.isArray(value) ? value.filter((one) => one && typeof one === "object") : [];

function readLevel(
  answer: Record<string, unknown>,
  requestedDifficulty: RequiredDifficultyLevel,
): DifficultyValidationResult {
  // The service promises the words of the list, but not their capitals.
  const validationOutcome = String(answer.validationOutcome).toLowerCase();
  try {
    return normalizeDifficultyValidationResult({ ...answer, validationOutcome }, requestedDifficulty);
  } catch {
    throw new ClaudeError("failed");
  }
}
