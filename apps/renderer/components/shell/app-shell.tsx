'use client'

import { useEffect, useRef, useState } from 'react'

import type { NavigationDestinationId } from '@sona/domain/contracts/shell-bootstrap'

import {
  addAddress,
  BUILD,
  go,
  leaveFor,
  leaveRound,
  LISTEN,
  openFreshLibrary,
  openLesson,
  REVIEW,
  TODAY,
  usePage,
  type Page,
} from '../../lib/address'
import { refreshNumbers, useNewVersion, useReturn } from '../../lib/use-return'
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
import { ADDRESSES, MainMenu } from './main-menu'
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
  // The three kinds of practice start on Today, and the menu shows only when the round is over.
  review: 'dashboard',
  listen: 'dashboard',
  build: 'dashboard',
  settings: 'settings',
  unknown: null,
}

export function AppShell() {
  const { ready } = useShellBootstrap()
  const page = usePage()
  const activeDestination = page && DESTINATIONS[page.name]
  /** The card that Today showed. Its answer is open at once. */
  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const [isRoundOpen, setIsRoundOpen] = useState(true)
  const [isExerciseOpen, setIsExerciseOpen] = useState(true)
  const isReview = page?.name === 'review'
  const exercise = page?.name === 'listen' || page?.name === 'build' ? page.name : null
  const isInRound = (isReview && isRoundOpen) || (exercise !== null && isExerciseOpen)
  const isLesson = page?.name === 'lesson' || page?.name === 'edit'
  const isAdd = page?.name === 'add'
  const mainRef = useRef<HTMLElement | null>(null)
  /** The page of now, and the one before it. */
  const [[pageName, lastPageName], setPageNames] = useState([page?.name, undefined as Page['name'] | undefined])
  if (page?.name !== pageName) {
    setPageNames([page?.name, pageName])
  }

  useReturn()
  useNewVersion(page)
  useTopColour(page?.name)

  /** A round that is over is no place to come back to, and a wrong address neither. */
  const open = (isReview || exercise) && !isInRound ? leaveRound : page?.name === 'unknown' ? leaveFor : go
  const stopRound = () => leaveFor(TODAY)
  const selectDestination = (destination: NavigationDestinationId) => {
    if (destination === 'dashboard' && page?.name === 'today') {
      // A card can be due again by now.
      refreshNumbers()
      mainRef.current!.scrollTop = 0
    } else if (destination === 'library') {
      openFreshLibrary(open)
    } else {
      open(ADDRESSES[destination])
    }
  }

  useEffect(() => {
    // The Library knows its own place.
    if (mainRef.current && page?.name !== 'library') {
      mainRef.current.scrollTop = 0
    }
    if (page?.name !== 'review') {
      setOpenCardId(null)
    }
  }, [page?.name])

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
        <MainMenu activeDestination={activeDestination} onSelect={selectDestination} />
      )}
      <main
        className={cn(
          'relative min-h-0 min-w-0 flex-1 overflow-y-auto',
          // These pages have squares that follow the width. A scroll bar that comes and goes would shake them.
          isInRound
            ? 'not-tall:[scrollbar-gutter:stable]'
            : activeDestination === 'dashboard' && '[scrollbar-gutter:stable]',
        )}
        id="main-content"
        // A new page starts at its top. Today and its three kinds of practice are pages of their own.
        key={isReview ? 'review' : (exercise ?? activeDestination)}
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
            <ListenScreen onRead={(id) => openLesson(id)} onRoundOpenChange={setIsExerciseOpen} onStop={stopRound} />
          ) : exercise === 'build' ? (
            <BuildScreen onRead={(id) => openLesson(id)} onRoundOpenChange={setIsExerciseOpen} onStop={stopRound} />
          ) : isReview ? (
            <ReviewScreen
              firstOpenCardId={openCardId}
              onAddLesson={() => open(addAddress())}
              onMakeLesson={() => open(addAddress('cards'))}
              onRead={(id) => openLesson(id, leaveRound)}
              onRoundOpenChange={setIsRoundOpen}
              onStop={stopRound}
            />
          ) : activeDestination === 'dashboard' ? (
            <HomeDashboardScreen
              isAfterLesson={lastPageName === 'lesson' || lastPageName === 'edit'}
              onAddLesson={() => go(addAddress())}
              onBuild={() => go(BUILD)}
              onListen={() => go(LISTEN)}
              onRead={(id) => openLesson(id)}
              onShowMeaning={(cardId) => {
                setOpenCardId(cardId)
                go(REVIEW)
              }}
            />
          ) : activeDestination === 'library' ? (
            <ContentLibraryScreen />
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
