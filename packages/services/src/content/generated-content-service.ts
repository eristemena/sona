import type { SaveContentDraft } from '@sona/data/sqlite/content-library-repository'
import {
  assertGenerationTopic,
  buildContentBlockId,
  buildContentItemId,
  createGeneratedDuplicateCheckText,
  createGeneratedSearchText,
  deriveGeneratedTitle,
  formatGenerationProvenanceDetail,
  normalizeGeneratedSentences,
  TEXT_MODEL,
  toDifficultyBadge,
  type DifficultyValidationResult,
  type RequiredDifficultyLevel,
} from "@sona/domain/content";
import { localJsSegmenter } from "@sona/domain/tokenizer/local-js-segmenter";
import type { GeneratePracticeSentencesInput } from '@sona/domain/contracts/content-library'
import { validateCorpusSegment } from '@sona/domain/provenance/corpus-segment'

/** A lesson needs two or three requests, and nginx stops waiting after 150 seconds. */
const LESSON_LIMIT_MS = 120_000

export interface PracticeSentenceGenerator {
  generateSentences(input: {
    topic: string
    sentenceCount: number
    difficulty: RequiredDifficultyLevel
    signal?: AbortSignal
  }): Promise<{ sentences: string[] }>
  validateDifficulty(input: {
    topic: string
    requestedDifficulty: RequiredDifficultyLevel
    sentences: string[]
    signal?: AbortSignal
  }): Promise<DifficultyValidationResult>
}

interface GeneratedContentServiceRuntime {
  now: () => number
  lessonLimitMs?: number
}

export class GeneratedContentValidationRejectedError extends Error {}

export class GeneratedContentService {
  private lastIssuedTimestamp = 0

  constructor(
    private readonly generator: PracticeSentenceGenerator,
    private readonly runtime: GeneratedContentServiceRuntime = { now: () => Date.now() },
  ) {}

  async createFromTopic(input: GeneratePracticeSentencesInput): Promise<SaveContentDraft> {
    const createdAt = this.getCreatedAtTimestamp()
    const sessionId = `generation-request:${createdAt}`
    const topic = assertGenerationTopic(input.topic);
    const title = input.title?.trim() || deriveGeneratedTitle(topic);
    const signal = AbortSignal.timeout(this.runtime.lessonLimitMs ?? LESSON_LIMIT_MS);

    const generated = await this.generator.generateSentences({
      topic,
      sentenceCount: input.sentenceCount,
      difficulty: input.difficulty,
      signal,
    });
    const validation = await this.generator.validateDifficulty({
      topic,
      requestedDifficulty: input.difficulty,
      sentences: generated.sentences,
      signal,
    });

    if (validation.validationOutcome === 'rejected' || validation.validatedDifficulty === null) {
      throw new GeneratedContentValidationRejectedError(validation.explanation)
    }

    return this.createDraft({
      topic,
      title,
      sentences: generated.sentences,
      requestedDifficulty: input.difficulty,
      validatedDifficulty: validation.validatedDifficulty,
      validationOutcome: validation.validationOutcome,
      createdAt,
      sessionId,
      ...(input.confirmDuplicate !== undefined
        ? { confirmDuplicate: input.confirmDuplicate }
        : {}),
    });
  }

  /** A lesson from sentences that are already checked. */
  createFromCards(input: {
    cardWords: string[]
    sentences: string[]
    requestedDifficulty: RequiredDifficultyLevel
    validatedDifficulty: RequiredDifficultyLevel
  }): SaveContentDraft {
    const createdAt = this.getCreatedAtTimestamp()
    const topic = input.cardWords.join(', ')

    return this.createDraft({
      topic,
      source: `From your cards: ${topic}`,
      title: `My words, ${new Date(createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`,
      sentences: input.sentences,
      requestedDifficulty: input.requestedDifficulty,
      validatedDifficulty: input.validatedDifficulty,
      validationOutcome: input.validatedDifficulty === input.requestedDifficulty ? 'accepted' : 'relabeled',
      createdAt,
      sessionId: `generation-request:${createdAt}`,
    })
  }

  private getCreatedAtTimestamp() {
    const nextTimestamp = this.runtime.now()
    const createdAt = nextTimestamp > this.lastIssuedTimestamp ? nextTimestamp : this.lastIssuedTimestamp + 1
    this.lastIssuedTimestamp = createdAt
    return createdAt
  }

  private createDraft(input: {
    topic: string
    source?: string
    title: string
    sentences: string[]
    requestedDifficulty: RequiredDifficultyLevel
    validatedDifficulty: RequiredDifficultyLevel
    validationOutcome: 'accepted' | 'relabeled'
    createdAt: number
    sessionId: string
    confirmDuplicate?: boolean
  }): SaveContentDraft {
    const normalizedSentences = normalizeGeneratedSentences(input.sentences)
    if (normalizedSentences.length === 0) {
      throw new Error('The AI wrote no Korean sentences. Try again.')
    }

    const title = input.title;
    const contentItemId = buildContentItemId({
      sourceType: 'generated',
      sourceLocator: input.sessionId,
      createdAt: input.createdAt,
    })

    const blocks = normalizedSentences.map((sentence, index) => {
      const sentenceOrdinal = index + 1
      const segment = validateCorpusSegment({
        id: `${contentItemId}:${sentenceOrdinal}`,
        sourceId: input.sessionId,
        sourceType: 'generated-sentence',
        stratum: 'generated',
        text: sentence,
        learnerApproved: true,
        capturedAt: new Date(input.createdAt).toISOString(),
      })

      return {
        id: buildContentBlockId({
          sourceType: "generated",
          sourceLocator: input.sessionId,
          contentItemCreatedAt: input.createdAt,
          sentenceOrdinal,
        }),
        contentItemId,
        korean: segment.text,
        romanization: null,
        tokens: localJsSegmenter
          .tokenize(segment.text)
          .map((surface) => ({ surface, normalized: surface })),
        annotations: {},
        difficulty: input.validatedDifficulty,
        sourceType: "generated" as const,
        audioOffset: null,
        sentenceOrdinal,
        createdAt: input.createdAt,
      };
    })

    const provenanceDetail = formatGenerationProvenanceDetail({
      topic: input.topic,
      source: input.source,
      requestedDifficulty: input.requestedDifficulty,
      validatedDifficulty: input.validatedDifficulty,
      validationOutcome: input.validationOutcome,
      requestedDifficultyBadge: toDifficultyBadge(input.requestedDifficulty),
      validatedDifficultyBadge: toDifficultyBadge(input.validatedDifficulty),
    })

    return {
      item: {
        id: contentItemId,
        title,
        sourceType: "generated",
        isSong: false,
        difficulty: input.validatedDifficulty,
        difficultyLabel: toDifficultyBadge(input.validatedDifficulty),
        provenanceLabel: "Generation request",
        sourceLocator: input.sessionId,
        provenanceDetail,
        searchText: createGeneratedSearchText(
          title,
          input.topic,
          normalizedSentences,
        ),
        duplicateCheckText:
          createGeneratedDuplicateCheckText(normalizedSentences),
        createdAt: input.createdAt,
      },
      blocks,
      sourceRecord: {
        contentItemId,
        originMode: "generation-request",
        filePath: null,
        url: null,
        sessionId: input.sessionId,
        displaySource: provenanceDetail,
        requestedDifficulty: input.requestedDifficulty,
        validatedDifficulty: input.validatedDifficulty,
        capturedAt: input.createdAt,
      },
      generationRequest: {
        sessionId: input.sessionId,
        topic: input.topic,
        requestedDifficulty: input.requestedDifficulty,
        generatorModel: TEXT_MODEL,
        validatorModel: TEXT_MODEL,
        validatedDifficulty: input.validatedDifficulty,
        validationOutcome: input.validationOutcome,
        createdAt: input.createdAt,
      },
      ...(input.confirmDuplicate !== undefined
        ? { confirmDuplicate: input.confirmDuplicate }
        : {}),
    };
  }
}