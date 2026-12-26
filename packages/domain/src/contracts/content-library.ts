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

export const CONTENT_CHANNELS = {
  listLibraryItems: 'sona:content:list-library-items',
  getContentBlocks: 'sona:content:get-content-blocks',
  importSrt: 'sona:content:import-srt',
  createArticleFromPaste: 'sona:content:create-article-from-paste',
  createArticleFromUrl: 'sona:content:create-article-from-url',
  generatePracticeSentences: 'sona:content:generate-practice-sentences',
  getCardWords: 'sona:content:get-card-words',
  startCardLesson: 'sona:content:start-card-lesson',
  getCardLesson: 'sona:content:get-card-lesson',
  closeCardLesson: 'sona:content:close-card-lesson',
  deleteContent: 'sona:content:delete-content',
  updateContent: 'sona:content:update-content',
} as const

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
  | { op: 'add'; korean: string; insertAfterOrdinal: number }
  | { op: 'delete'; blockId: string }

export interface UpdateContentInput {
  contentItemId: string
  title?: string
  difficulty?: RequiredDifficultyLevel
  blockOps: UpdateContentBlockOp[]
  acknowledgeReviewCardDeletion?: boolean
  /** What the learner saw when the edit began. The save is refused when the lesson is different now. */
  expected?: {
    title: string
    difficulty: RequiredDifficultyLevel
    sentences: string[]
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
  reviewCardCount: number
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