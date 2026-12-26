import {
  assertGenerationTopic,
  buildCardCheckSystemPrompt,
  buildCardCheckUserPrompt,
  buildCardSentencesSystemPrompt,
  buildCardSentencesUserPrompt,
  buildGenerationSystemPrompt,
  buildGenerationUserPrompt,
  buildLineEnglishSystemPrompt,
  buildLineEnglishUserPrompt,
  buildValidationSystemPrompt,
  buildValidationUserPrompt,
  CARD_LESSON_DIFFICULTY,
  checkWrittenLines,
  normalizeDifficultyValidationResult,
  normalizeGeneratedSentences,
  type CardLessonRequest,
  type CardSentences,
  type DifficultyValidationResult,
  type LineEnglishRequest,
  type RefusedSentences,
  type RequiredDifficultyLevel,
  type WrittenLine,
} from "@sona/domain/content";
import type {
  ReadingAnnotationLookupRequest,
  ReadingAnnotationProviderAdapter,
  ReadingAnnotationResponse,
  ReadingGrammarExplanationRequest,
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
      system: buildCardSentencesSystemPrompt(),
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
      system: buildCardCheckSystemPrompt(),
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

  /** The English of the asked lines, in their order. Null for a line without a good answer. */
  async writeLineEnglish(request: LineEnglishRequest): Promise<Array<string | null>> {
    const answer = await this.claude.ask({
      model: this.modelId,
      system: buildLineEnglishSystemPrompt(),
      user: buildLineEnglishUserPrompt(request),
      schema: objectOf({ lines: listOf(objectOf({ number: NUMBER, firstWord: TEXT, english: TEXT })) }),
      maxTokens: LESSON_TOKENS,
    });

    const lines = checkWrittenLines(request, objectsIn(answer.lines) as unknown as WrittenLine[]);
    if (lines.every((line) => line === null)) {
      throw new ClaudeError("failed");
    }
    return lines;
  }

  lookupWord(request: ReadingAnnotationLookupRequest): Promise<ReadingAnnotationResponse> {
    return this.explain(request, false);
  }

  explainGrammar(request: ReadingGrammarExplanationRequest): Promise<ReadingAnnotationResponse> {
    return this.explain(request, true);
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
    const answer = await this.claude.ask({
      model: this.modelId,
      system:
        "Given the Korean sentence and the tapped word, return compact JSON only. Explain the tapped word or construction in this sentence, not as a dictionary gloss. Keep English natural and learner-safe.",
      user: [
        `Sentence context: ${request.sentenceContext}`,
        `Tapped token: ${request.token}`,
        request.canonicalForm
          ? `Known canonical form for internal caching only: ${request.canonicalForm}`
          : null,
        withGrammar
          ? "Return JSON with: surface, romanization, meaning, pattern, register, sentence_translation, grammarExplanation. Keep grammarExplanation concise and specific to this sentence."
          : "Return JSON with: surface, romanization, meaning, pattern, register, sentence_translation.",
        // These go on a small window and on review cards. Without this the model writes whole paragraphs.
        "Keep these short, as on a flashcard, with no explanation in them: meaning is the English of the word in this sentence, at most 6 words. pattern is only the name of the pattern, at most 6 words. register is at most 3 words.",
      ]
        .filter(Boolean)
        .join("\n"),
      schema: objectOf({
        surface: TEXT,
        meaning: TEXT,
        romanization: TEXT,
        pattern: TEXT,
        register: TEXT,
        sentence_translation: TEXT,
        ...(withGrammar && { grammarExplanation: TEXT }),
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
      pattern: read("pattern") || "Unknown pattern",
      register: read("register") || "Unknown register",
      sentenceTranslation: read("sentence_translation"),
      grammarExplanation: withGrammar ? read("grammarExplanation") : null,
    };
    // Without these it is no explanation, and it would stay saved for a month.
    if (!saved.meaning || !saved.sentenceTranslation || saved.grammarExplanation === "") {
      throw new ClaudeError("failed");
    }
    return { ...saved, modelId: this.modelId, responseJson: JSON.stringify(saved) };
  }
}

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
