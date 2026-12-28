import { createHash, randomUUID } from 'node:crypto'

import {
  addWrittenWordType,
  canHaveWordType,
  checkWordType,
  readWrittenWordType,
  toWordLookupResult,
  type AnnotationCacheEntry,
  type GrammarExplanationInput,
  type MeaningLanguage,
  type WordLookupInput,
  type WordLookupResult,
  type WordType,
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
  private readonly wordTypeQueue = new Map<string, Promise<void>>()

  constructor(private readonly options: AnnotationCacheServiceOptions) {
    this.now = options.now ?? (() => Date.now())
  }

  /** A saved word shows at once. Throws the reason when there is none and none can be made. */
  async lookupWord(input: WordLookupInput, options: AnnotationLookupOptions = {}): Promise<WordLookupResult> {
    const canonicalCandidate = canonicalOf(input, options)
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

  /**
   * The kind and the basic form for a saved answer that never got them. The rest of the answer stays. Null when there is
   * no clear one, undefined when nobody can be asked. Throws the reason when Claude cannot be asked, and then nothing is saved.
   */
  async ensureWordType(input: WordLookupInput, options: AnnotationLookupOptions = {}): Promise<WordType | null | undefined> {
    const canonicalForm = canonicalOf(input, options)
    const cached = this.findSaved(input, canonicalForm)
    if (!cached || !canHaveWordType(input.token)) {
      return undefined
    }
    if (!readWrittenWordType(cached.responseJson)) {
      const key = queueKeyOf(cached, input)
      // An answer that is made again now brings it along.
      await (this.refreshQueue.get(key) ?? this.wordTypeQueue.get(key) ?? this.askWordType(cached, input, key))
    }
    return this.findWordType(input, canonicalForm)
  }

  /** Only what is saved. Undefined when nobody asked yet. */
  findWordType(input: Omit<WordLookupInput, 'tokenIndex'>, canonicalForm: string): WordType | null | undefined {
    const saved = this.findSaved(input, normalizeLookupToken(canonicalForm))
    return saved ? wordTypeOf(saved, input) : undefined
  }

  async drainRefreshQueue(): Promise<void> {
    await Promise.allSettled([...this.refreshQueue.values()])
  }

  private findSaved(input: Omit<WordLookupInput, 'tokenIndex'>, canonicalForm: string): AnnotationCacheEntry | null {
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
    return this.toResult(served, input)
  }

  private saveAnswer(
    response: ReadingAnnotationResponse,
    input: WordLookupInput,
    existingEntry: AnnotationCacheEntry | null,
  ): WordLookupResult {
    // A line that is there stays, also one that came while this answer was made.
    const wordType = readWrittenWordType(this.findSaved(input, normalizeLookupToken(response.canonicalForm))?.responseJson ?? '')
    const entry = this.buildEntry({
      response: wordType ? { ...response, responseJson: addWrittenWordType(response.responseJson, wordType) } : response,
      sentenceContextHash: hashSentenceContext(input.sentenceContext),
      surface: existingEntry?.surface ?? input.token,
      existingEntry,
      timestamp: this.now(),
    })
    this.options.repository.saveAnnotationCacheEntry(entry, languageOf(input))
    return this.toResult(entry, input)
  }

  private toResult(entry: AnnotationCacheEntry, input: WordLookupInput): WordLookupResult {
    const wordType = wordTypeOf(entry, input)
    return { ...toWordLookupResult(entry), ...(wordType !== undefined && { wordType }) }
  }

  private askWordType(entry: AnnotationCacheEntry, input: WordLookupInput, key: string): Promise<void> {
    const { provider, repository } = this.options
    const request = provider
      .writeWordType({
        language: languageOf(input),
        token: input.token,
        sentenceContext: input.sentenceContext,
        meaning: entry.meaning,
      })
      .then((written) => {
        // "Explain grammar" can be faster, or "Clear" was pressed.
        const current = this.findSaved(input, entry.canonicalForm)
        if (current && !readWrittenWordType(current.responseJson)) {
          repository.saveAnnotationCacheEntry(
            { ...current, responseJson: addWrittenWordType(current.responseJson, written) },
            languageOf(input),
          )
        }
      })
      .finally(() => this.wordTypeQueue.delete(key))
    this.wordTypeQueue.set(key, request)
    return request
  }

  private scheduleRefresh(entry: AnnotationCacheEntry, input: WordLookupInput): void {
    const cacheKey = queueKeyOf(entry, input)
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
    let renewed: AnnotationCacheEntry | null = null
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
      // The old answer stays.
    }

    // The learner can ask for the grammar while this waits. That newer answer stays.
    const current = this.findSaved(input, entry.canonicalForm)
    if (current && current.refreshedAt === entry.refreshedAt) {
      repository.saveAnnotationCacheEntry(renewed ?? { ...current, refreshState: 'stale' }, languageOf(input))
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
const languageOf = ({ language }: Pick<WordLookupInput, 'language'>): MeaningLanguage => language ?? 'en'

const canonicalOf = (input: WordLookupInput, { canonicalCandidate }: AnnotationLookupOptions) =>
  normalizeLookupToken(canonicalCandidate ?? input.token)

/** One request at a time for each saved answer. */
const queueKeyOf = ({ canonicalForm, sentenceContextHash }: AnnotationCacheEntry, input: WordLookupInput) =>
  `${languageOf(input)}:${canonicalForm}:${sentenceContextHash}`

/** Null when the word has none. Undefined when nobody asked yet. */
function wordTypeOf({ responseJson }: AnnotationCacheEntry, input: Pick<WordLookupInput, 'language' | 'token'>): WordType | null | undefined {
  const written = readWrittenWordType(responseJson)
  if (written) {
    return checkWordType(input.token, written, languageOf(input))
  }
  return canHaveWordType(input.token) ? undefined : null
}

export function hashSentenceContext(sentenceContext: string): string {
  return createHash('sha256').update(sentenceContext.trim().replace(/\s+/g, ' ')).digest('hex')
}

function normalizeLookupToken(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}