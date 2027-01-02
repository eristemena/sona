import type { MeaningLanguage } from '../content/meaning-language.js'
import type { KnownWord, SearchLine } from '../content/word-search.js'
import type {
  Annotation,
  CardLessonState,
  CardWordChoice,
  ContentBlock,
  ContentLibraryItem,
  ContentSourceType,
  DifficultyLevel,
  LibraryFilter,
  RequiredDifficultyLevel,
  Token,
} from '../content/index.js'

export type {
  Annotation,
  CardLessonState,
  CardWordChoice,
  ContentBlock,
  ContentLibraryItem,
  ContentSourceType,
  DifficultyLevel,
  LibraryFilter,
  RequiredDifficultyLevel,
  Token,
}

export interface ImportSrtInput {
  fileName: string
  fileContent: string
  title?: string
  difficulty: RequiredDifficultyLevel
  confirmDuplicate?: boolean
}

export interface CreateArticleFromPasteInput {
  title?: string
  text: string
  difficulty: RequiredDifficultyLevel
  confirmDuplicate?: boolean
  /** Then each line stays one line. */
  isSong?: boolean
}

export interface SetSongInput {
  contentItemId: string
  isSong: boolean
}

export interface CreateArticleFromUrlInput {
  url: string
  title?: string
  difficulty: RequiredDifficultyLevel
  confirmDuplicate?: boolean
}

export interface StartCardLessonInput {
  /** 3 to 6, as the page shows them. */
  reviewCardIds: string[]
  /** Of the meanings. Without it: a page from before Indonesian, so English. */
  language?: MeaningLanguage
}

export interface GeneratePracticeSentencesInput {
  topic: string
  /** Without it, the topic is the title. */
  title?: string
  sentenceCount: number
  difficulty: RequiredDifficultyLevel
  confirmDuplicate?: boolean
}

export interface SaveContentSuccess {
  ok: true
  item: Omit<ContentLibraryItem, 'difficultyLabel' | 'sourceLocator' | 'searchText' | 'duplicateCheckText'> & {
    difficultyBadge: ContentLibraryItem['difficultyLabel']
    blockCount: number
  }
  blocks: Array<
    Omit<ContentBlock, 'contentItemId'> & {
      annotations: Record<string, Annotation | null>
      tokens: Token[] | null
    }
  >
}

/** All lines of all lessons, for the search in the browser. */
export interface LessonLines {
  /** Of the translations. */
  language: MeaningLanguage
  lines: SearchLine[]
  words: KnownWord[]
}

/** Where the learner is in a lesson. */
export interface LessonPlace {
  /** 1 is the first sentence that the lesson has now. */
  sentenceNumber: number
  /** Then the lesson opens at sentence 1 again. */
  isFinished: boolean
  lastReadAt: number
}

export type LibraryLesson = SaveContentSuccess['item'] & {
  /** `null`: it was never opened. */
  place: LessonPlace | null
}

export interface DuplicateWarningResult {
  ok: false
  reason: 'duplicate-warning'
  message: string
  matchingItemIds: string[]
}

export interface SaveContentFailure {
  ok: false
  reason: 'invalid-input' | 'validation-rejected' | 'provider-unavailable' | 'scrape-failed'
  message: string
}

export type SaveContentResult = SaveContentSuccess | DuplicateWarningResult | SaveContentFailure

export interface DeleteContentResult {
  deletedId: string
}

export type UpdateContentBlockOp =
  | { op: 'edit'; blockId: string; korean: string }
  | { op: 'add'; korean: string; insertAfterOrdinal: number; startsParagraph?: boolean }
  | { op: 'delete'; blockId: string }

export interface UpdateContentInput {
  contentItemId: string
  title?: string
  difficulty?: RequiredDifficultyLevel
  /** The steps of a page from before "Edit as text". With `lines` it is empty. */
  blockOps: UpdateContentBlockOp[]
  /** All lines, as the lesson is after the save. Sona finds the old ones among them. It needs `expected`. */
  lines?: Array<{ korean: string; startsParagraph?: boolean }>
  /**
   * The ids of the saved lines that start a paragraph now. Without it, the page is from before the spaces, and they
   * stay.
   */
  paragraphStarts?: string[]
  acknowledgeReviewCardDeletion?: boolean
  /** What the learner saw when the edit began. The save is refused when the lesson is different now. */
  expected?: {
    title: string
    difficulty: RequiredDifficultyLevel
    sentences: string[]
    paragraphStarts?: string[]
  }
}

export interface UpdateContentSuccess {
  ok: true
  item: SaveContentSuccess['item']
  blocks: SaveContentSuccess['blocks']
}

export interface UpdateContentBlockHasReviewCards {
  ok: false
  reason: 'block-has-review-cards'
  blockIds: string[]
  /** Only the cards that are lost: their word is not in the lesson any more. */
  reviewCardCount: number
  lostWords: string[]
  message: string
}

export interface UpdateContentFailure {
  ok: false
  reason: 'invalid-input' | 'not-found'
  message: string
}

export type UpdateContentResult =
  | UpdateContentSuccess
  | UpdateContentBlockHasReviewCards
  | UpdateContentFailure
