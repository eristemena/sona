import type { SaveContentDraft } from '@sona/data/sqlite/content-library-repository'
import {
  buildContentBlockId,
  buildContentItemId,
  createArticleDuplicateCheckText,
  createArticleSearchText,
  deriveArticleTitle,
  deriveSongTitle,
  normalizeArticleText,
  splitSongParagraphs,
  splitTextParagraphs,
  toDifficultyBadge,
} from '@sona/domain/content'
import { localJsSegmenter } from "@sona/domain/tokenizer/local-js-segmenter";
import type { CreateArticleFromPasteInput, CreateArticleFromUrlInput } from '@sona/domain/contracts/content-library'
import { validateCorpusSegment } from '@sona/domain/provenance/corpus-segment'

import { ArticleScraper } from '../providers/article-scraper.js'

interface ArticleContentServiceRuntime {
  now: () => number
}

export class ArticleContentService {
  private lastIssuedTimestamp = 0

  constructor(
    private readonly articleScraper: ArticleScraper = new ArticleScraper(),
    private readonly runtime: ArticleContentServiceRuntime = { now: () => Date.now() },
  ) {}

  private getCreatedAtTimestamp() {
    const nextTimestamp = this.runtime.now()
    const createdAt = nextTimestamp > this.lastIssuedTimestamp ? nextTimestamp : this.lastIssuedTimestamp + 1
    this.lastIssuedTimestamp = createdAt
    return createdAt
  }

  createFromPaste(input: CreateArticleFromPasteInput): SaveContentDraft {
    const createdAt = this.getCreatedAtTimestamp()
    const sessionId = `article-paste:${createdAt}`

    return this.createDraft({
      text: input.text,
      difficulty: input.difficulty,
      createdAt,
      sourceLocator: sessionId,
      provenanceLabel: 'Article paste',
      provenanceDetail: 'Pasted from the learner clipboard.',
      originMode: 'article-paste',
      sessionId,
      url: null,
      isSong: input.isSong ?? false,
      ...(input.title !== undefined ? { providedTitle: input.title } : {}),
      ...(input.confirmDuplicate !== undefined ? { confirmDuplicate: input.confirmDuplicate } : {}),
    })
  }

  async createFromUrl(input: CreateArticleFromUrlInput): Promise<SaveContentDraft> {
    const scrapedArticle = await this.articleScraper.scrape(input.url)
    const createdAt = this.getCreatedAtTimestamp()

    return this.createDraft({
      text: scrapedArticle.text,
      ...(scrapedArticle.shownText !== undefined ? { shownText: scrapedArticle.shownText } : {}),
      difficulty: input.difficulty,
      createdAt,
      sourceLocator: scrapedArticle.url,
      provenanceLabel: 'Article scrape',
      provenanceDetail: scrapedArticle.url,
      originMode: 'article-scrape',
      sessionId: null,
      url: scrapedArticle.url,
      isSong: false,
      ...(input.title !== undefined ? { providedTitle: input.title } : {}),
      ...(scrapedArticle.title !== null ? { scrapedTitle: scrapedArticle.title } : {}),
      ...(input.confirmDuplicate !== undefined ? { confirmDuplicate: input.confirmDuplicate } : {}),
    })
  }

  private readSong({ providedTitle, text }: { providedTitle?: string; text: string }) {
    const lines = splitSongParagraphs(text)
    if (lines.length === 0) {
      throw new Error('Write or paste a song first.')
    }
    return { lines, title: deriveSongTitle(providedTitle, lines[0]!.korean) }
  }

  private readText(input: { providedTitle?: string; scrapedTitle?: string | null; text: string; shownText?: string; url: string | null }) {
    const normalizedText = normalizeArticleText(input.text)
    if (!normalizedText) {
      throw new Error('Write or paste a Korean text first.')
    }

    const lines = splitTextParagraphs(input.text, input.shownText)
    if (lines.length === 0) {
      throw new Error('Sona found no Korean sentences.')
    }

    const title = deriveArticleTitle({
      ...(input.providedTitle !== undefined ? { providedTitle: input.providedTitle } : {}),
      ...(input.scrapedTitle !== undefined ? { scrapedTitle: input.scrapedTitle } : {}),
      ...(input.url !== null ? { url: input.url } : {}),
      text: normalizedText,
    })
    return { lines, title }
  }

  private createDraft(input: {
    text: string
    shownText?: string
    providedTitle?: string
    scrapedTitle?: string | null
    difficulty: CreateArticleFromPasteInput['difficulty']
    createdAt: number
    sourceLocator: string
    provenanceLabel: string
    provenanceDetail: string
    originMode: 'article-paste' | 'article-scrape'
    sessionId: string | null
    url: string | null
    isSong: boolean
    confirmDuplicate?: boolean
  }): SaveContentDraft {
    const { lines, title } = input.isSong ? this.readSong(input) : this.readText(input)
    const contentItemId = buildContentItemId({
      sourceType: 'article',
      sourceLocator: input.sourceLocator,
      createdAt: input.createdAt,
    })

    const sentences = lines.map(({ korean }) => korean)
    const blocks = lines.map(({ korean: sentence, startsParagraph }, index) => {
      const sentenceOrdinal = index + 1
      const segment = validateCorpusSegment({
        id: `${contentItemId}:${sentenceOrdinal}`,
        sourceId: input.sourceLocator,
        sourceType: 'article',
        stratum: 'article',
        text: sentence,
        learnerApproved: true,
        capturedAt: new Date(input.createdAt).toISOString(),
      })

      return {
        id: buildContentBlockId({
          sourceType: "article",
          sourceLocator: input.sourceLocator,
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
        difficulty: input.difficulty,
        sourceType: "article" as const,
        audioOffset: null,
        sentenceOrdinal,
        ...(startsParagraph && { startsParagraph }),
        createdAt: input.createdAt,
      };
    })

    return {
      item: {
        id: contentItemId,
        title,
        sourceType: 'article',
        isSong: input.isSong,
        difficulty: input.difficulty,
        difficultyLabel: toDifficultyBadge(input.difficulty),
        provenanceLabel: input.provenanceLabel,
        sourceLocator: input.sourceLocator,
        provenanceDetail: input.provenanceDetail,
        searchText: createArticleSearchText(title, sentences, input.provenanceDetail),
        duplicateCheckText: createArticleDuplicateCheckText(sentences),
        createdAt: input.createdAt,
      },
      blocks,
      sourceRecord: {
        contentItemId,
        originMode: input.originMode,
        filePath: null,
        url: input.url,
        sessionId: input.sessionId,
        displaySource: input.provenanceDetail,
        requestedDifficulty: null,
        validatedDifficulty: null,
        capturedAt: input.createdAt,
      },
      ...(input.confirmDuplicate !== undefined ? { confirmDuplicate: input.confirmDuplicate } : {}),
    }
  }
}