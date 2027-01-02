'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import {
  addAddress,
  currentAddress,
  editLesson,
  go,
  goBack,
  knownLessonId,
  leaveFor,
  leaveForLibrary,
  lessonKey,
  libraryAddress,
  openLesson,
  openLine,
  usePage,
  useVisit,
  useWayBack,
  type Page,
} from '../../lib/address'
import {
  CONTENT_LIBRARY_FILTER_OPTIONS,
  fitsFilter,
  getAddedTexts,
  getLessonCountText,
  getLineCountLabel,
  getNothingFoundText,
} from '../../lib/content-library-filters'
import { forgetLines, loadLines } from '../../lib/lesson-lines'
import { useContentLibrary } from '../../lib/use-content-library'
import { useIsPhone } from '../../lib/use-is-phone'
import { savedOpen, savedRow, savedSearch, savedSort, useListNote } from '../../lib/use-list-note'
import { usePageTitle } from '../../lib/use-page-title'
import { useFreshNumbers } from '../../lib/use-return'
import { readField } from '../../lib/use-word-search'
import { SERVER_UNREACHABLE_MESSAGE } from '../../lib/web-api'
import { ReadingView } from '../reading/reading-view'
import { Button } from '../ui/button'
import { LoadError } from '../ui/error-message'
import { KoreanText } from '../ui/korean-text'
import { MissingPage } from '../ui/missing-page'
import { AddLessonPage, WAYS } from './add-lesson-page'
import { CardLessonNotice } from './card-lesson-notice'
import { ContentDeleteDialog } from './content-delete-dialog'
import { ContentLibraryToolbar } from './content-library-toolbar'
import { LessonEditor } from './lesson-editor'
import { LessonFrame } from './lesson-frame'
import { EmptyList, LessonList } from './lesson-list'
import { EmptyLines, LineResults, rowKey } from './line-results'

const NO_LESSONS: string[] = []
const LIST: Page = { name: 'library', filter: 'all' }

/** For the browser tab, and so for its history and bookmarks. */
function getTitle(page: Page, lessonName: string): string {
  switch (page.name) {
    case 'add':
      return WAYS.find(({ id }) => id === page.way)?.name ?? 'Add a lesson'
    case 'lesson':
      return lessonName
    case 'edit':
      return `Edit ${lessonName}`
    default: {
      const filter = page.name === 'library' && page.filter !== 'all' ? page.filter : null
      const name = CONTENT_LIBRARY_FILTER_OPTIONS.find(({ id }) => id === filter)?.label
      return name ? `${name} - Library` : 'Library'
    }
  }
}

/** The Library, Add a lesson, a lesson and Edit lesson. The address says which one. */
export function ContentLibraryScreen() {
  const page = usePage() ?? LIST
  const filter = page.name === 'library' ? page.filter : 'all'
  const isList = page.name === 'library'
  const library = useContentLibrary(filter, isList)
  const { errorMessage, isLoading, lessons, reload, save, search, shownLessons, sort } = library
  /** The lessons with all their found lines, for one search. */
  const [open, setOpen] = useState(() => ({ text: readField(savedSearch()), lessons: savedOpen() }))
  const openGroups = open.text === search.shownText || search.shownText === '' ? open.lessons : NO_LESSONS
  /** The found line that gets the focus. */
  const [focusRow, setFocusRow] = useState<string | null>(null)
  const forgetRow = useCallback(() => setFocusRow(null), [])
  const isPhone = useIsPhone()
  /** The row that gets the focus. */
  const [focus, setFocus] = useState<{ id: string; at: 'name' | 'menu' } | null>(null)
  const forgetFocus = useCallback(() => setFocus(null), [])
  const focusName = (id: string | undefined) => setFocus(id === undefined ? null : { id, at: 'name' })
  /** The row that had the focus goes away, so the next one gets it. */
  const focusNextTo = (lesson: LibraryLesson) => {
    const rows = shownLessons.filter((one) => one.id === lesson.id || fitsFilter(one, filter))
    const at = rows.findIndex(({ id }) => id === lesson.id)
    focusName((rows[at + 1] ?? rows[at - 1])?.id)
  }
  const [pendingDelete, setPendingDelete] = useState<LibraryLesson | null>(null)
  const addedTexts = useMemo(() => getAddedTexts(lessons ?? []), [lessons])
  const [lastPage, setLastPage] = useState<Page>(page)
  const visit = useVisit()
  const [lastVisit, setLastVisit] = useState(visit)

  const key = 'key' in page ? page.key : null
  const openLessonItem = key === null ? undefined : lessons?.find(({ id }) => lessonKey(id) === key)
  /** Before the list of now is there, a lesson that was opened here is known too. */
  const isListReady = lessons !== null && !isLoading
  const openId = openLessonItem?.id ?? (key === null || isListReady ? undefined : knownLessonId(key))
  const isMissing = key !== null && isListReady && !openLessonItem

  // The page can also change with Back and Forward in the browser.
  if (page !== lastPage) {
    setLastPage(page)
    setPendingDelete(null)
    library.forgetMove()
    if (page.name === 'library' && 'key' in lastPage) {
      setFocusRow(savedRow())
      focusName(savedRow() ? undefined : lessons?.find(({ id }) => lessonKey(id) === lastPage.key)?.id)
      // The place of the lesson is another one now.
      reload()
    }
  }
  // Each Library in the history has its own search. A click on "Library" in the menu starts without one.
  if (visit !== lastVisit) {
    setLastVisit(visit)
    if (page.name === 'library') {
      library.forgetMove()
      search.restore(savedSearch())
      setOpen({ text: readField(savedSearch()), lessons: savedOpen() })
      library.setSort(savedSort())
    }
  }

  // An open lesson, and the text of a form, stay as they are. The list is loaded when it shows again.
  const [isListOld, setIsListOld] = useState(false)
  const { refresh } = library
  useFreshNumbers(() => setIsListOld(true))
  useEffect(() => {
    if (isListOld && isList) {
      setIsListOld(false)
      refresh()
    }
  }, [isList, isListOld, refresh])

  const sectionRef = useRef<HTMLElement | null>(null)
  const rememberRow = useListNote({
    areRowsThere: isListReady && search.isDone,
    isList,
    open: openGroups,
    search: search.typed,
    sectionRef,
    sort,
  })

  const wayBack = useWayBack()
  usePageTitle(isMissing ? 'Lesson not found' : getTitle(page, openLessonItem?.title ?? 'Lesson'))

  if (page.name === 'add') {
    return (
      <AddLessonPage
        lessons={lessons ?? []}
        onAdded={(id, isOpen) => (isOpen ? openLesson(id, leaveFor) : library.refresh())}
        onCardLessonReady={(id) => {
          forgetLines()
          reload()
          openLesson(id, leaveFor)
        }}
        onSave={save}
        way={page.way}
      />
    )
  }

  if (key !== null && (!openId || (page.name === 'edit' && !openLessonItem))) {
    return (
      <LessonFrame errorMessage={isLoading ? null : errorMessage} onRetry={reload}>
        {isMissing ? (
          <MissingPage
            href={wayBack.name === 'Library' ? wayBack.address : libraryAddress()}
            link="Open the Library"
            onGo={leaveForLibrary}
            title="This lesson is not in your Library"
          >
            It was deleted, or the address is wrong.
          </MissingPage>
        ) : null}
      </LessonFrame>
    )
  }

  if (page.name === 'edit' && openLessonItem) {
    const editAddress = currentAddress()
    const close = () => goBack(`/lessons/${key}`, { losesText: true })

    return (
      <LessonEditor
        lesson={openLessonItem}
        onClose={close}
        onSave={async (input) => {
          const result = await save((contentApi) => contentApi.updateContent(input), 'Your changes were not saved.')
          // The learner can be on another page now.
          if (result.ok && currentAddress() === editAddress) {
            close()
          }
          return result
        }}
      />
    )
  }

  if (openId) {
    const place = openLessonItem?.place
    return (
      <ReadingView
        contentItemId={openId}
        // Two steps in the history can have the same lesson, each at its own line.
        key={visit}
        level={openLessonItem?.difficultyBadge}
        line={page.name === 'lesson' ? page.line : null}
        onEdit={openLessonItem ? () => editLesson(openId) : undefined}
        savedLine={place && !place.isFinished ? place.sentenceNumber : null}
        title={openLessonItem?.title}
      />
    )
  }

  const add = () => go(addAddress())
  const pasteSong = () => {
    if (isPhone) {
      // There, the ways are the page before it.
      add()
    }
    go(addAddress('song'))
  }
  const move = async (lesson: LibraryLesson, undo = false) => {
    const result = await library.moveLesson(lesson, !lesson.isSong, undo)
    if (result === 'gone') {
      focusNextTo(lesson)
    } else if (undo && result === 'moved') {
      setFocus({ id: lesson.id, at: 'menu' })
    }
  }
  const showCardLesson = (id: string) => {
    if (!lessons?.some((lesson) => lesson.id === id)) {
      forgetLines()
      library.refresh()
    }
  }
  const openRow = (id: string, line: number) => {
    rememberRow(rowKey(id, line))
    if (line === 0) {
      openLesson(id)
    } else {
      openLine(id, line)
    }
  }
  const { found } = search
  const lineCount = library.groups.reduce((sum, { lines }) => sum + lines.length, 0)
  const isAfterLessons = shownLessons.length > 0
  /** Another tab has a lesson or a line with it. */
  const isElsewhere = found !== null && filter !== 'all' && found.names.size + found.lines.size > 0
  const nothingText = getNothingFoundText(filter, search.shownText, isElsewhere)
  const isNothing = !isAfterLessons && lineCount === 0 && !search.isLoading && !(search.failure && found)
  const countText =
    !lessons?.length || isLoading || search.isLoading
      ? ''
      : `${getLessonCountText(library.resultCount, lessons.length)}${
          lineCount > 0 ? `, ${getLineCountLabel(lineCount)} with ${found!.words.join(' or ')}` : ''
        }`
  const sheet =
    'sheet px-5 pb-10 pt-[26px] max-tablet:flex-1 max-tablet:shadow-none tablet:px-8 tablet:py-7 desktop:px-12 desktop:py-8'

  if (!isLoading && !errorMessage && lessons?.length === 0) {
    return (
      <section aria-label="Lessons" className={sheet} ref={sectionRef}>
        <CardLessonNotice
          className="mb-7 border-t-0 border-b border-b-(--gridlo) pt-0 tablet:pt-0"
          onReady={showCardLesson}
        />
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
    <section aria-label="Lessons" className={sheet} ref={sectionRef}>
      <ContentLibraryToolbar
        activeFilter={filter}
        activeSort={sort}
        onFilterChange={(next) => go(libraryAddress(next), { replace: true })}
        onOpenAddContent={add}
        onSearch={search.enter}
        onSearchChange={search.type}
        onSortChange={library.setSort}
        resultCount={library.resultCount}
        search={search.typed}
        totalCount={lessons?.length || null}
      />

      {/* Once after each search or tab, and not after each key. */}
      <p className="sr-only" data-count role="status">
        <KoreanText>{countText}</KoreanText>
      </p>
      <p className="sr-only" data-move role="status">
        {library.lastMove?.message}
      </p>
      <CardLessonNotice
        // The button that had the focus is gone.
        onClosed={() => focusName(shownLessons[0]?.id)}
        onReady={showCardLesson}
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
              filter={filter}
              focus={focus}
              lastMove={library.lastMove}
              lessons={shownLessons}
              marks={search.names}
              onDelete={setPendingDelete}
              onEdit={editLesson}
              onFocused={forgetFocus}
              onMove={(lesson, undo) => void move(lesson, undo)}
              onOpen={(id) => {
                rememberRow(null)
                openLesson(id)
              }}
            />
          ) : null}
          {search.isLoading ? (
            <EmptyLines isAfterLessons={isAfterLessons} />
          ) : search.failure && found ? (
            <LoadError
              className="border-t border-(--grid) py-7"
              help="You can still search by lesson name."
              message={search.failure}
              onRetry={() => loadLines()}
            />
          ) : lineCount > 0 ? (
            <LineResults
              addedTexts={addedTexts}
              focus={focusRow}
              groups={library.groups}
              isAfterLessons={isAfterLessons}
              language={search.language}
              onFocused={forgetRow}
              onOpen={openRow}
              onShowAll={(id) => setOpen({ text: search.shownText, lessons: [...openGroups, id] })}
              open={openGroups}
              words={found!.words}
            />
          ) : null}
          {isNothing && lessons?.length ? (
            <div className="border-t border-(--grid) py-7">
              <p className="text-[19px]">
                <KoreanText>{nothingText}</KoreanText>
              </p>
              {isElsewhere ? (
                <Button className="mt-5" onClick={() => go(libraryAddress(), { replace: true })}>
                  Search all lessons
                </Button>
              ) : found ? (
                <Button className="mt-5" onClick={() => search.type('')}>
                  Clear search
                </Button>
              ) : filter === 'song' ? (
                <>
                  <p className="mt-1.5 text-(--soft) tablet:text-[17px]">
                    Paste a song, or open the menu of a lesson and choose “Move to Songs”.
                  </p>
                  <Button className="mt-5 min-h-[46px] px-5" onClick={pasteSong}>
                    Paste a song
                  </Button>
                </>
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
            focusNextTo(pendingDelete)
            setPendingDelete(null)
          }}
        />
      ) : null}
    </section>
  )
}
