import { withoutKoreanBrackets } from './korean-text.js'
import type { MeaningLanguage } from './meaning-language.js'
import type { WordType } from './word-type.js'

export type AnnotationCacheState = 'fresh' | 'stale' | 'refreshing' | 'miss'

export interface WordLookupInput {
  blockId: string
  token: string
  tokenIndex: number
  sentenceContext: string
  /** Of the answer. Without it: a page from before Indonesian, so English. */
  language?: MeaningLanguage
}

export interface WordLookupResult {
  canonicalForm: string
  surface: string
  meaning: string
  romanization: string
  pattern: string
  register: string
  sentenceTranslation: string
  grammarExplanation: string | null
  /** Null: the word has none. Not there: nobody asked yet, and the page can ask with `ensureWordType`. */
  wordType?: WordType | null
  cacheState: AnnotationCacheState
  modelId: string | null
}

export interface GrammarExplanationInput extends WordLookupInput {
  canonicalForm?: string
}

export interface AnnotationCacheEntry {
  id: string
  canonicalForm: string
  sentenceContextHash: string
  surface: string
  meaning: string
  romanization: string
  pattern: string
  register: string
  sentenceTranslation: string
  grammarExplanation: string | null
  modelId: string
  responseJson: string
  createdAt: number
  refreshedAt: number
  staleAfter: number
  lastServedAt: number
  refreshState: Exclude<AnnotationCacheState, 'miss'>
}

export function createLookupUnavailableResult(token: string): WordLookupResult {
  return {
    canonicalForm: token,
    surface: token,
    meaning: '',
    romanization: '',
    pattern: '',
    register: '',
    sentenceTranslation: 'Sona could not look up this word.',
    grammarExplanation: null,
    wordType: null,
    cacheState: 'miss',
    modelId: null,
  }
}

/** What the page gets. The saved text stays as Claude wrote it. */
export function toWordLookupResult(entry: AnnotationCacheEntry): WordLookupResult {
  return {
    canonicalForm: entry.canonicalForm,
    surface: entry.surface,
    meaning: withoutKoreanBrackets(entry.meaning),
    romanization: entry.romanization,
    pattern: entry.pattern,
    register: entry.register,
    sentenceTranslation: entry.sentenceTranslation,
    grammarExplanation: entry.grammarExplanation,
    cacheState: entry.refreshState,
    modelId: entry.modelId,
  }
}