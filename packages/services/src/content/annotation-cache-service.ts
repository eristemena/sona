import { createHash, randomUUID } from 'node:crypto'

import {
  toWordLookupResult,
  type AnnotationCacheEntry,
  type GrammarExplanationInput,
  type MeaningLanguage,
  type WordLookupInput,
  type WordLookupResult,
} from '@sona/domain/content'
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'
import type {
  ReadingAnnotationProviderAdapter,
  ReadingAnnotationResponse,
} from '@sona/integrations/llm/provider-adapter'

/** Sona does not read it any more. The version before does, so the way back works as it did. */
const STALE_AFTER_MS = 30 * 24 * 60 * 60 * 1000

interface AnnotationCacheServiceOptions {
  repository: SqliteContentLibraryRepository
  provider: ReadingAnnotationProviderAdapter
  now?: () => number
}

interface AnnotationLookupOptions {
  canonicalCandidate?: string | null
}

export class AnnotationCacheService {
  private readonly now: () => number
  private readonly refreshQueue = new Map<string, Promise<void>>()

  constructor(private readonly options: AnnotationCacheServiceOptions) {
    this.now = options.now ?? (() => Date.now())
  }

  /** A saved word shows at once. Throws the reason when there is none and none can be made. */
  async lookupWord(input: WordLookupInput, options: AnnotationLookupOptions = {}): Promise<WordLookupResult> {
    const canonicalCandidate = normalizeLookupToken(options.canonicalCandidate ?? input.token)
    const cached = this.findSaved(input, canonicalCandidate)
    if (cached) {
      return this.serveSaved(cached, input)
    }

    const response = await this.options.provider.lookupWord({
      language: languageOf(input),
      token: input.token,
      sentenceContext: input.sentenceContext,
      canonicalForm: canonicalCandidate,
    })
    return this.saveAnswer(response, input, null)
  }

  /** The same for a word with its grammar. */
  async explainGrammar(input: GrammarExplanationInput, options: AnnotationLookupOptions = {}): Promise<WordLookupResult> {
    const canonicalCandidate = normalizeLookupToken(options.canonicalCandidate ?? input.canonicalForm ?? input.token)
    const cached = this.findSaved(input, canonicalCandidate)
    if (cached?.grammarExplanation) {
      return this.serveSaved(cached, input)
    }

    const response = await this.options.provider.explainGrammar({
      language: languageOf(input),
      token: input.token,
      sentenceContext: input.sentenceContext,
      canonicalForm: cached?.canonicalForm ?? canonicalCandidate,
    })
    return this.saveAnswer(response, input, cached)
  }

  async drainRefreshQueue(): Promise<void> {
    await Promise.allSettled([...this.refreshQueue.values()])
  }

  private findSaved(input: WordLookupInput, canonicalForm: string): AnnotationCacheEntry | null {
    return this.options.repository.findAnnotationForLookup({
      language: languageOf(input),
      surface: input.token,
      canonicalForm,
      sentenceContextHash: hashSentenceContext(input.sentenceContext),
    })
  }

  /** Shows the saved entry now. One of another model is made again in the background, for the next time. */
  private serveSaved(cached: AnnotationCacheEntry, input: WordLookupInput): WordLookupResult {
    const timestamp = this.now()
    const stale = this.isStale(cached)
    const served = {
      ...cached,
      lastServedAt: timestamp,
      refreshState: stale ? (cached.refreshState === 'refreshing' ? 'refreshing' : 'stale') : 'fresh',
    } satisfies AnnotationCacheEntry
    this.options.repository.saveAnnotationCacheEntry(served, languageOf(input))

    if (stale) {
      this.scheduleRefresh(served, input)
    }
    return toWordLookupResult(served)
  }

  private saveAnswer(
    response: ReadingAnnotationResponse,
    input: WordLookupInput,
    existingEntry: AnnotationCacheEntry | null,
  ): WordLookupResult {
    const entry = this.buildEntry({
      response,
      sentenceContextHash: hashSentenceContext(input.sentenceContext),
      surface: existingEntry?.surface ?? input.token,
      existingEntry,
      timestamp: this.now(),
    })
    this.options.repository.saveAnnotationCacheEntry(entry, languageOf(input))
    return toWordLookupResult(entry)
  }

  private scheduleRefresh(entry: AnnotationCacheEntry, input: WordLookupInput): void {
    const cacheKey = `${languageOf(input)}:${entry.canonicalForm}:${entry.sentenceContextHash}`
    if (this.refreshQueue.has(cacheKey)) {
      return
    }

    const refreshingEntry = {
      ...entry,
      refreshState: 'refreshing',
    } satisfies AnnotationCacheEntry
    this.options.repository.saveAnnotationCacheEntry(refreshingEntry, languageOf(input))

    const refreshPromise = this.refreshEntry(refreshingEntry, input).finally(() => {
      this.refreshQueue.delete(cacheKey)
    })

    this.refreshQueue.set(cacheKey, refreshPromise)
  }

  private async refreshEntry(entry: AnnotationCacheEntry, input: WordLookupInput): Promise<void> {
    const { provider, repository } = this.options
    const request = {
      language: languageOf(input),
      token: input.token,
      sentenceContext: input.sentenceContext,
      canonicalForm: entry.canonicalForm,
    }
    let renewed: AnnotationCacheEntry
    try {
      renewed = this.buildEntry({
        // One request for both, so a saved grammar explanation is not lost.
        response: await (entry.grammarExplanation ? provider.explainGrammar(request) : provider.lookupWord(request)),
        sentenceContextHash: entry.sentenceContextHash,
        surface: entry.surface,
        existingEntry: entry,
        timestamp: this.now(),
      })
    } catch {
      renewed = { ...entry, refreshState: 'stale' }
    }

    // The learner can ask for the grammar while this waits. That newer answer stays.
    const current = this.findSaved(input, entry.canonicalForm)
    if (current && current.refreshedAt === entry.refreshedAt) {
      repository.saveAnnotationCacheEntry(renewed, languageOf(input))
    }
  }

  private buildEntry(input: {
    response: ReadingAnnotationResponse
    sentenceContextHash: string
    surface: string
    existingEntry: AnnotationCacheEntry | null
    timestamp: number
  }): AnnotationCacheEntry {
    return {
      id: input.existingEntry?.id ?? randomUUID(),
      canonicalForm: normalizeLookupToken(input.response.canonicalForm || input.surface),
      sentenceContextHash: input.sentenceContextHash,
      surface: input.response.surface,
      meaning: input.response.meaning,
      romanization: input.response.romanization,
      pattern: input.response.pattern,
      register: input.response.register,
      sentenceTranslation: input.response.sentenceTranslation,
      grammarExplanation: input.response.grammarExplanation,
      modelId: input.response.modelId,
      responseJson: input.response.responseJson,
      createdAt: input.existingEntry?.createdAt ?? input.timestamp,
      refreshedAt: input.timestamp,
      staleAfter: input.timestamp + STALE_AFTER_MS,
      lastServedAt: input.timestamp,
      refreshState: 'fresh',
    }
  }

  /** The word and its sentence do not change, so an answer does not get old. Only another model can say it better. */
  private isStale(entry: AnnotationCacheEntry): boolean {
    return entry.modelId !== this.options.provider.modelId
  }
}

/** The answer is asked, saved and made again only in the language of the page. */
const languageOf = ({ language }: WordLookupInput): MeaningLanguage => language ?? 'en'

export function hashSentenceContext(sentenceContext: string): string {
  return createHash('sha256').update(sentenceContext.trim().replace(/\s+/g, ' ')).digest('hex')
}

function normalizeLookupToken(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}