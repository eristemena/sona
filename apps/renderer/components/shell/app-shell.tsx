'use client'

import { useEffect, useRef, useState } from 'react'

import type { NavigationDestinationId } from '@sona/domain/contracts/shell-bootstrap'

import { addAddress, BUILD, go, libraryAddress, LISTEN, openLesson, TODAY, usePage, type Page } from '../../lib/address'
import { useFreshNumbers, useNewVersion, useReturn } from '../../lib/use-return'
import { useShellBootstrap } from '../../lib/use-shell-bootstrap'
import { useTopColour } from '../../lib/use-top-colour'
import { cn } from '../../lib/utils'
import { BuildScreen } from '../exercise/build-screen'
import { ContentLibraryScreen } from '../library/content-library-screen'
import { ListenScreen } from '../listen/listen-screen'
import { HomeDashboardScreen } from '../review/home-dashboard-screen'
import { ReviewScreen } from '../review/review-screen'
import { ThemeSettings } from '../settings/theme-settings'
import { LeaveQuestion } from './leave-question'
import { MainMenu } from './main-menu'
import { UnknownPage } from './unknown-page'

/** The colour at the top of each page. In its own window on a phone, the strip above the page has the same one. */
const TOPS: Partial<Record<Page['name'], 'paper' | 'paper-on-phone'>> = {
  library: 'paper-on-phone',
  settings: 'paper-on-phone',
  lesson: 'paper',
  edit: 'paper',
}

/** Where the menu stands. */
const DESTINATIONS: Record<Page['name'], NavigationDestinationId | null> = {
  today: 'dashboard',
  library: 'library',
  add: 'library',
  lesson: 'library',
  edit: 'library',
  review: 'review',
  // They start on Today, and the menu shows only when the round is over.
  listen: 'dashboard',
  build: 'dashboard',
  settings: 'settings',
  unknown: null,
}

const ADDRESSES: Record<NavigationDestinationId, string> = {
  dashboard: TODAY,
  library: libraryAddress(),
  review: '/review',
  settings: '/settings',
}

export function AppShell() {
  const { ready, state } = useShellBootstrap()
  const page = usePage()
  const activeDestination = page && DESTINATIONS[page.name]
  const [reviewDueCount, setReviewDueCount] = useState<number | null>(null)
  /** The card that Today showed. Its answer is open at once. */
  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const [isRoundOpen, setIsRoundOpen] = useState(true)
  const [isExerciseOpen, setIsExerciseOpen] = useState(true)
  const exercise = page?.name === 'listen' || page?.name === 'build' ? page.name : null
  const isInRound = (page?.name === 'review' && isRoundOpen) || (exercise !== null && isExerciseOpen)
  const isLesson = page?.name === 'lesson' || page?.name === 'edit'
  const isAdd = page?.name === 'add'
  const mainRef = useRef<HTMLElement | null>(null)
  const [freshCount, setFreshCount] = useState(0)

  useReturn()
  useNewVersion(page)
  useTopColour(page?.name)
  useFreshNumbers(() => setFreshCount((count) => count + 1))

  const addLesson = () => go(addAddress())

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0
    }
    if (page?.name !== 'review') {
      setOpenCardId(null)
    }
  }, [page?.name])

  // Today and Review know the number themselves, and it changes there.
  const needsDueCount =
    ready && (activeDestination === 'library' || activeDestination === 'settings' || (exercise !== null && !isExerciseOpen))
  useEffect(() => {
    if (!needsDueCount || typeof window.sona?.review === 'undefined') {
      return
    }

    let active = true
    void window.sona.review.getQueue('chosen', 1).then(
      (snapshot) => active && setReviewDueCount(snapshot.dueCount),
      () => active && setReviewDueCount(null),
    )

    return () => {
      active = false
    }
  }, [activeDestination, freshCount, needsDueCount])

  return (
    <div className="flex h-(--window-height) flex-col overflow-hidden" data-top={(page && TOPS[page.name]) ?? 'desk'}>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          // The address stays the address of the page.
          event.preventDefault()
          mainRef.current?.focus()
        }}
      >
        Go to the content
      </a>
      {/* A lesson, Add a lesson and a round have their own way back. */}
      {page === null || isLesson || isAdd || isInRound ? null : (
        <MainMenu
          activeDestination={activeDestination}
          navigation={state.navigation}
          onSelect={(destination) => go(ADDRESSES[destination])}
          reviewDueCount={reviewDueCount}
        />
      )}
      <main
        className={cn(
          'relative min-h-0 min-w-0 flex-1 overflow-y-auto',
          // These pages have squares that follow the width. A scroll bar that comes and goes would shake them.
          isInRound
            ? 'not-tall:[scrollbar-gutter:stable]'
            : (activeDestination === 'dashboard' || activeDestination === 'review') && '[scrollbar-gutter:stable]',
        )}
        id="main-content"
        // A new page starts at its top.
        key={exercise ?? activeDestination}
        ref={mainRef}
        tabIndex={-1}
      >
        <div
          className={cn(
            isLesson
              ? 'flex h-full flex-col'
              : isAdd
                ? 'mx-auto flex min-h-full w-full max-w-[1440px] flex-col tablet:px-8 tablet:pb-[calc(32px+var(--edge-bottom))] desktop:px-12'
              : isInRound
                ? 'mx-auto flex min-h-full w-full max-w-[1440px] flex-col px-3 pb-[max(12px,var(--edge-bottom))] tablet:px-8 tablet:pb-[max(32px,var(--edge-bottom))] desktop:px-12 tall:h-full'
                : cn(
                    'mx-auto w-full max-w-[1440px] px-5 pt-5 tablet:px-8 tablet:pb-[calc(40px+var(--edge-bottom))] tablet:pt-1 desktop:px-12',
                    // On a phone, Today with one card and both exercises fits at 844 px.
                    page?.name === 'today' ? 'max-tablet:pb-5' : 'max-tablet:pb-10',
                    // On a phone these pages are one sheet, without a desk around it.
                    (activeDestination === 'library' || activeDestination === 'settings') &&
                      'max-tablet:flex max-tablet:min-h-full max-tablet:flex-col max-tablet:p-0',
                  ),
          )}
        >
          {!ready || page === null ? (
            <div className="sheet after-a-moment h-[60vh]" />
          ) : exercise === 'listen' ? (
            <ListenScreen onRead={openLesson} onRoundOpenChange={setIsExerciseOpen} onStop={() => go(TODAY)} />
          ) : exercise === 'build' ? (
            <BuildScreen onRead={openLesson} onRoundOpenChange={setIsExerciseOpen} onStop={() => go(TODAY)} />
          ) : activeDestination === 'dashboard' ? (
            <HomeDashboardScreen
              onAddLesson={addLesson}
              onBuild={() => go(BUILD)}
              onDueCountChange={setReviewDueCount}
              onListen={() => go(LISTEN)}
              onRead={openLesson}
              onShowMeaning={(cardId) => {
                setOpenCardId(cardId)
                go(ADDRESSES.review)
              }}
            />
          ) : activeDestination === 'library' ? (
            <ContentLibraryScreen />
          ) : activeDestination === 'review' ? (
            <ReviewScreen
              firstOpenCardId={openCardId}
              onAddLesson={addLesson}
              onDueCountChange={setReviewDueCount}
              onMakeLesson={() => go(addAddress('cards'))}
              onRead={openLesson}
              onRoundOpenChange={setIsRoundOpen}
              onStop={() => go(TODAY)}
            />
          ) : activeDestination === 'settings' ? (
            <ThemeSettings />
          ) : (
            <UnknownPage />
          )}
        </div>
      </main>
      <LeaveQuestion />
    </div>
  )
}
