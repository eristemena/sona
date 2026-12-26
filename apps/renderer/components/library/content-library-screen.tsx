'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import { getAddedTexts, getNothingFoundText } from '../../lib/content-library-filters'
import { useContentLibrary } from '../../lib/use-content-library'
import { usePageTitle } from '../../lib/use-page-title'
import { SERVER_UNREACHABLE_MESSAGE } from '../../lib/web-api'
import { ReadingView } from '../reading/reading-view'
import { Button } from '../ui/button'
import { LoadError } from '../ui/error-message'
import { KoreanText } from '../ui/korean-text'
import { AddLessonPage } from './add-lesson-page'
import { ContentDeleteDialog } from './content-delete-dialog'
import { ContentLibraryToolbar } from './content-library-toolbar'
import { LessonEditor } from './lesson-editor'
import { EmptyList, LessonList } from './lesson-list'

type Page =
  | { name: 'list' }
  | { name: 'add' }
  | { name: 'read'; id: string }
  /** The way out goes back to where it was opened. */
  | { name: 'edit'; id: string; from: 'list' | 'read' }

const LIST: Page = { name: 'list' }

export type LibraryPageKind = 'list' | 'add' | 'lesson'

interface ContentLibraryScreenProps {
  /** Opens this lesson first. */
  autoOpenContentItemId?: string | null
  /** Add a lesson, Reading and Edit lesson have no menu. */
  onPageChange?: (page: LibraryPageKind) => void
  /** Add a lesson is open at once. */
  startsWithAdd?: boolean
}

export function ContentLibraryScreen({
  autoOpenContentItemId = null,
  onPageChange,
  startsWithAdd = false,
}: ContentLibraryScreenProps = {}) {
  const library = useContentLibrary()
  const { errorMessage, filter, isLoading, lessons, reload, save, search, setSearch, shownLessons, sort } = library
  const [page, setPage] = useState<Page>(() =>
    autoOpenContentItemId ? { name: 'read', id: autoOpenContentItemId } : startsWithAdd ? { name: 'add' } : LIST,
  )
  const pageNow = useRef(page)
  const [lastOpenId, setLastOpenId] = useState<string | null>(null)
  const forgetLastOpen = useCallback(() => setLastOpenId(null), [])
  const [pendingDelete, setPendingDelete] = useState<LibraryLesson | null>(null)
  const addedTexts = useMemo(() => getAddedTexts(lessons ?? []), [lessons])

  const openLesson = 'id' in page ? lessons?.find(({ id }) => id === page.id) : undefined
  const lessonName = openLesson?.title ?? 'Lesson'
  usePageTitle({ list: 'Library', add: 'Add a lesson', read: lessonName, edit: `Edit ${lessonName}` }[page.name])

  const pageKind = page.name === 'list' || page.name === 'add' ? page.name : 'lesson'
  useEffect(() => {
    onPageChange?.(pageKind)

    return () => onPageChange?.('list')
  }, [onPageChange, pageKind])

  function goTo(next: Page) {
    if (next.name === 'list' && 'id' in page) {
      setLastOpenId(page.id)
      // The place of the lesson is another one now.
      reload()
    }
    pageNow.current = next
    setPage(next)
  }

  if (page.name === 'add') {
    return (
      <AddLessonPage
        lessons={lessons ?? []}
        onAdded={(id) => {
          if (pageNow.current === page) {
            goTo({ name: 'read', id })
          } else {
            // The learner did not wait for it.
            library.refresh()
          }
        }}
        onBack={() => goTo(LIST)}
        onSave={save}
      />
    )
  }

  if (page.name === 'edit' && openLesson) {
    const { from, id } = page
    const close = () => goTo(from === 'read' ? { name: 'read', id } : LIST)

    return (
      <LessonEditor
        lesson={openLesson}
        onBackToLibrary={() => goTo(LIST)}
        onClose={close}
        onSave={async (input) => {
          const result = await save((contentApi) => contentApi.updateContent(input), 'Your changes were not saved.')
          if (result.ok) {
            close()
          }
          return result
        }}
      />
    )
  }

  if ('id' in page) {
    const { id } = page

    return (
      <ReadingView
        contentItemId={id}
        level={openLesson?.difficultyBadge}
        onBack={() => goTo(LIST)}
        onEdit={openLesson ? () => goTo({ name: 'edit', id, from: 'read' }) : undefined}
        title={openLesson?.title}
      />
    )
  }

  const add = () => goTo({ name: 'add' })
  const sheet =
    'sheet px-5 pb-10 pt-[26px] max-tablet:flex-1 max-tablet:shadow-none tablet:px-8 tablet:py-7 desktop:px-12 desktop:py-8'

  if (!isLoading && !errorMessage && lessons?.length === 0) {
    return (
      <section aria-label="Lessons" className={sheet}>
        <h1 className="title">No lessons yet</h1>
        <p className="mt-4 text-[19px]">
          Add a text that you want to read. Sona cuts it into sentences and reads it to you.
        </p>
        <Button className="mt-7" onClick={add} variant="primary">
          Add a lesson
        </Button>
      </section>
    )
  }

  return (
    <section aria-label="Lessons" className={sheet}>
      <ContentLibraryToolbar
        activeFilter={filter}
        activeSort={sort}
        onFilterChange={library.setFilter}
        onOpenAddContent={add}
        onSearchChange={setSearch}
        onSortChange={library.setSort}
        resultCount={shownLessons.length}
        search={search}
        totalCount={lessons?.length || null}
      />

      {isLoading ? (
        <EmptyList />
      ) : (
        <>
          {errorMessage ? (
            <LoadError
              className="border-t border-(--grid) py-7"
              help={
                errorMessage === SERVER_UNREACHABLE_MESSAGE
                  ? 'Your lessons will show when the server runs again.'
                  : null
              }
              message={errorMessage}
              onRetry={reload}
            />
          ) : null}
          {shownLessons.length > 0 ? (
            <LessonList
              addedTexts={addedTexts}
              lastOpenId={lastOpenId}
              lessons={shownLessons}
              onDelete={setPendingDelete}
              onEdit={(id) => goTo({ name: 'edit', id, from: 'list' })}
              onFocused={forgetLastOpen}
              onOpen={(id) => goTo({ name: 'read', id })}
            />
          ) : lessons?.length ? (
            <div className="border-t border-(--grid) py-7">
              <p className="text-[19px]">
                <KoreanText>{getNothingFoundText(filter, search)}</KoreanText>
              </p>
              {search.trim() ? (
                <Button className="mt-5" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      {pendingDelete ? (
        <ContentDeleteDialog
          item={pendingDelete}
          onClose={() => setPendingDelete(null)}
          onDelete={library.deleteLesson}
          onDeleted={() => {
            // The row that had the focus is gone, so the next one gets it.
            const at = shownLessons.indexOf(pendingDelete)
            setLastOpenId((shownLessons[at + 1] ?? shownLessons[at - 1])?.id ?? null)
            setPendingDelete(null)
          }}
        />
      ) : null}
    </section>
  )
}
