'use client'

import { X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import {
  getLessonSource,
  getNothingFoundText,
  getSentenceCountLabel,
  getSourceTypeLabel,
  type ContentBlockSummary,
  type LibraryItemSummary,
} from '../../lib/content-library-filters'
import { useContentLibrary } from '../../lib/use-content-library'
import { usePageTitle } from '../../lib/use-page-title'
import { cn } from '../../lib/utils'
import { SERVER_UNREACHABLE_MESSAGE } from '../../lib/web-api'
import { ContentEditView } from '../reading/content-edit-view'
import { ReadingView } from '../reading/reading-view'
import { Button } from '../ui/button'
import { ErrorMessage, LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { AddContentDialog } from './add-content-dialog'
import { ContentDeleteDialog } from './content-delete-dialog'
import { ContentLibraryCard } from './content-library-card'
import { ContentLibraryToolbar } from './content-library-toolbar'

function toReadingFallbackBlock(block: ContentBlockSummary) {
  return {
    id: block.id,
    contentItemId: "",
    korean: block.korean,
    romanization: block.romanization,
    audioOffset: block.audioOffset,
    sentenceOrdinal: block.sentenceOrdinal,
    tokens: (block.tokens ?? []).map((token, index) => ({
      index,
      surface: token.surface,
      ...(typeof token.normalized === "string"
        ? { normalized: token.normalized }
        : {}),
      ...(typeof token.start === "number" ? { start: token.start } : {}),
      ...(typeof token.end === "number" ? { end: token.end } : {}),
    })),
  };
}

function ContentDetailPane({
  errorMessage,
  isLoadingBlocks,
  item,
  onClose,
  onDelete,
  onOpen,
  selectedBlocks,
}: {
  errorMessage: string | null
  isLoadingBlocks: boolean
  item: LibraryItemSummary
  onClose: () => void
  onDelete: (item: LibraryItemSummary) => void
  onOpen: (contentItemId: string) => void
  selectedBlocks: ContentBlockSummary[]
}) {
  const source = getLessonSource(item)

  return (
    <section
      aria-label="The chosen lesson"
      className="sheet min-w-0 px-5 py-6 tablet:px-8 desktop:sticky desktop:top-0"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-(--soft)">
            {getSourceTypeLabel(item.sourceType)} · <span lang="ko">{item.difficultyBadge}</span>
          </p>
          <h2 className="section-title mt-1">{item.title}</h2>
        </div>
        <button
          aria-label="Close"
          className="-mr-3 -mt-2 grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-(--gridlo)"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" className="size-[22px]" />
        </button>
      </div>

      <p className="mt-2 text-(--soft)">{getSentenceCountLabel(item.blockCount)}</p>
      <p className="mt-2 text-(--soft)">{source.text}</p>
      {source.url ? (
        <a
          className="line-clamp-2 break-all underline underline-offset-4"
          href={source.url}
          rel="noreferrer"
          target="_blank"
          title={source.url}
        >
          {source.url.replace(/^https?:\/\//, '')}
        </a>
      ) : null}

      {errorMessage ? (
        <ErrorMessage className="mt-5">{errorMessage}</ErrorMessage>
      ) : isLoadingBlocks ? (
        <Loading className="mt-5 h-40" />
      ) : (
        <ul className="mt-5" lang="ko">
          {selectedBlocks.slice(0, 4).map((block) => (
            <li className="border-t border-(--gridlo) py-3 font-ko text-[19px] leading-[1.6]" key={block.id}>
              {block.korean}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex gap-3">
        <Button className="flex-1" onClick={() => onOpen(item.id)}>
          Open
        </Button>
        <Button className="flex-1" onClick={() => onDelete(item)} variant="danger">
          Delete
        </Button>
      </div>
    </section>
  )
}

interface ContentLibraryScreenProps {
  autoOpenContentItemId?: string | null
  onAutoOpenHandled?: () => void
  /** Reading and Edit use the full page. */
  onLessonOpenChange?: (isOpen: boolean) => void
  /** Add a lesson is open at once. */
  startsWithAdd?: boolean
}

export function ContentLibraryScreen({
  autoOpenContentItemId = null,
  onAutoOpenHandled,
  onLessonOpenChange,
  startsWithAdd = false,
}: ContentLibraryScreenProps = {}) {
  const {
    blocksErrorMessage,
    createArticleFromPaste,
    createArticleFromUrl,
    deleteContent,
    errorMessage,
    generatePracticeSentences,
    importSrt,
    isLoadingBlocks,
    isLoadingItems,
    items,
    queryState,
    reload,
    selectItem,
    selectedBlocks,
    selectedItem,
    setFilter,
    setSearch,
    setSort,
    updateContent,
  } = useContentLibrary()
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(startsWithAdd)
  const [pendingDelete, setPendingDelete] = useState<LibraryItemSummary | null>(null)
  const [openedItemId, setOpenedItemId] = useState<string | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const detailRef = useRef<HTMLDivElement | null>(null)
  const isLessonOpen = openedItemId !== null
  const closeAddDialog = useCallback(() => setIsAddDialogOpen(false), [])

  const lessonName = selectedItem?.title ?? 'Lesson'
  usePageTitle(
    isLessonOpen
      ? isEditing
        ? `Edit ${lessonName}`
        : lessonName
      : isAddDialogOpen
        ? 'Add a lesson'
        : 'Library',
  )

  useEffect(() => {
    onLessonOpenChange?.(isLessonOpen)

    return () => onLessonOpenChange?.(false)
  }, [isLessonOpen, onLessonOpenChange])

  useEffect(() => {
    if (!autoOpenContentItemId) {
      return
    }

    const matchingItem = items.find((item) => item.id === autoOpenContentItemId)
    if (!matchingItem) {
      return
    }

    selectItem(matchingItem.id)
    setOpenedItemId(matchingItem.id)
    onAutoOpenHandled?.()
  }, [autoOpenContentItemId, items, onAutoOpenHandled, selectItem])

  function handleInspect(contentItemId: string) {
    selectItem(contentItemId)
    // On a small screen the lesson stands below the list.
    if (window.innerWidth < 1200) {
      requestAnimationFrame(() => detailRef.current?.scrollIntoView?.({ block: 'start' }))
    }
  }

  if (isLessonOpen) {
    return isEditing && selectedItem ? (
      <ContentEditView
        contentItemId={openedItemId}
        initialBlocks={selectedBlocks}
        initialDifficulty={selectedItem.difficulty}
        initialTitle={selectedItem.title}
        onDiscard={() => setIsEditing(false)}
        onSave={async (input) => {
          const result = await updateContent(input)
          if (result.ok) {
            setIsEditing(false)
          }
          return result
        }}
      />
    ) : (
      <ReadingView
        contentItemId={openedItemId}
        fallbackBlocks={selectedBlocks.map(toReadingFallbackBlock)}
        {...(selectedItem
          ? {
              fallbackMeta: {
                itemTitle: selectedItem.title,
                difficultyBadge: selectedItem.difficultyBadge,
                provenanceLabel: selectedItem.provenanceLabel,
                provenanceDetail: selectedItem.provenanceDetail,
              },
            }
          : {})}
        onBack={() => setOpenedItemId(null)}
        onEdit={() => setIsEditing(true)}
      />
    )
  }

  // After a failed reload the lessons that are known stay.
  const isLoaded = !isLoadingItems || queryState.totalCount > 0
  const hasNoLessons = isLoaded && !errorMessage && queryState.totalCount === 0

  return (
    <>
      <div className="flex flex-col gap-4 tablet:gap-6">
        {hasNoLessons ? (
          <section aria-label="Lessons" className="sheet px-5 py-7 tablet:px-10 tablet:py-10">
            <h1 className="title">No lessons yet</h1>
            <p className="mt-4 text-[19px]">
              Add a text that you want to read. Sona cuts it into sentences and reads it to you.
            </p>
            <Button className="mt-7" onClick={() => setIsAddDialogOpen(true)} variant="primary">
              Add a lesson
            </Button>
          </section>
        ) : (
          <>
            <ContentLibraryToolbar
              activeFilter={queryState.filter}
              activeSort={queryState.sort}
              onFilterChange={setFilter}
              onOpenAddContent={() => setIsAddDialogOpen(true)}
              onSearchChange={setSearch}
              onSortChange={setSort}
              resultCount={queryState.resultCount}
              search={queryState.search}
              totalCount={isLoaded && queryState.totalCount > 0 ? queryState.totalCount : null}
            />

            {errorMessage ? (
              <div className="sheet px-5 py-7 tablet:px-10">
                <LoadError
                  help={
                    errorMessage === SERVER_UNREACHABLE_MESSAGE
                      ? 'Your lessons will show when the server runs again.'
                      : null
                  }
                  message={errorMessage}
                  onRetry={() => void reload()}
                />
              </div>
            ) : null}

            <div
              className={cn(
                'grid gap-4 tablet:gap-6 desktop:items-start',
                selectedItem && 'desktop:grid-cols-[minmax(0,1fr)_400px]',
              )}
            >
              <section aria-label="Lessons" className="min-w-0">
                {!isLoaded ? (
                  <Loading className="sheet h-[50vh]" />
                ) : items.length === 0 && !errorMessage ? (
                  <div className="sheet px-5 py-7 tablet:px-10">
                    <p className="text-[19px]">{getNothingFoundText(queryState.filter, queryState.search)}</p>
                    {queryState.search.trim() ? (
                      <Button className="mt-5" onClick={() => setSearch('')}>
                        Clear search
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <div
                    className={cn(
                      'grid gap-4 tablet:grid-cols-2',
                      !selectedItem && 'desktop:grid-cols-3',
                    )}
                  >
                    {items.map((item) => (
                      <ContentLibraryCard
                        active={item.id === selectedItem?.id}
                        item={item}
                        key={item.id}
                        onDelete={setPendingDelete}
                        onInspect={handleInspect}
                      />
                    ))}
                  </div>
                )}
              </section>

              {selectedItem ? (
                <div className="min-w-0 self-stretch" ref={detailRef}>
                  <ContentDetailPane
                    errorMessage={blocksErrorMessage}
                    isLoadingBlocks={isLoadingBlocks}
                    item={selectedItem}
                    onClose={() => selectItem(null)}
                    onDelete={setPendingDelete}
                    onOpen={setOpenedItemId}
                    selectedBlocks={selectedBlocks}
                  />
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>

      {pendingDelete ? (
        <ContentDeleteDialog
          item={pendingDelete}
          onClose={() => setPendingDelete(null)}
          onDelete={deleteContent}
        />
      ) : null}
      {isAddDialogOpen ? (
        <AddContentDialog
          onClose={closeAddDialog}
          onSubmitArticlePaste={createArticleFromPaste}
          onSubmitArticleUrl={createArticleFromUrl}
          onSubmitGenerated={generatePracticeSentences}
          onSubmitSubtitle={importSrt}
        />
      ) : null}
    </>
  )
}
