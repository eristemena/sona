'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { NavigationDestinationId } from '@sona/domain/contracts/shell-bootstrap'

import { useActiveDestination } from '../../lib/use-active-destination'
import { useShellBootstrap } from '../../lib/use-shell-bootstrap'
import { cn } from '../../lib/utils'
import { ContentLibraryScreen, type LibraryPageKind } from '../library/content-library-screen'
import { HomeDashboardScreen } from '../review/home-dashboard-screen'
import { ReviewScreen } from '../review/review-screen'
import { ThemeSettings } from '../settings/theme-settings'
import { MainMenu } from './main-menu'

/** What a page does first when another page opens it. */
interface FirstStep {
  openLessonId?: string
  openCardId?: string
  isAddingLesson?: boolean
}

export function AppShell() {
  const { ready, state } = useShellBootstrap()
  const { activeDestination, setActiveDestination } = useActiveDestination()
  const [reviewDueCount, setReviewDueCount] = useState<number | null>(null)
  const [firstStep, setFirstStep] = useState<FirstStep>({})
  /** A lesson and Add a lesson have no menu. They have their own way back. */
  const [libraryPage, setLibraryPage] = useState<LibraryPageKind>('list')
  /** So does a round of cards. */
  const [isRoundOpen, setIsRoundOpen] = useState(true)
  const isInRound = ready && activeDestination === 'review' && isRoundOpen
  const mainRef = useRef<HTMLElement | null>(null)

  const goTo = useCallback(
    (destination: NavigationDestinationId, step: FirstStep = {}) => {
      setFirstStep(step)
      setActiveDestination(destination)
    },
    [setActiveDestination],
  )
  const openLesson = (openLessonId: string) => goTo('library', { openLessonId })
  const addLesson = () => goTo('library', { isAddingLesson: true })

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0
    }
  }, [libraryPage])

  useEffect(() => {
    setActiveDestination(state.defaultDestination)
  }, [setActiveDestination, state.defaultDestination])

  // Today and Review know the number themselves, and it changes there.
  const needsDueCount = ready && (activeDestination === 'library' || activeDestination === 'settings')
  useEffect(() => {
    if (!needsDueCount || typeof window.sona?.review === 'undefined') {
      return
    }

    let active = true
    void window.sona.review.getQueue(1).then(
      (snapshot) => active && setReviewDueCount(snapshot.dueCount),
      () => active && setReviewDueCount(null),
    )

    return () => {
      active = false
    }
  }, [activeDestination, needsDueCount])

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <a className="skip-link" href="#main-content">
        Go to the content
      </a>
      {libraryPage !== 'list' || isInRound ? null : (
        <MainMenu
          activeDestination={activeDestination}
          navigation={state.navigation}
          onSelect={(destination) => goTo(destination)}
          reviewDueCount={reviewDueCount}
        />
      )}
      <main
        className="relative min-h-0 min-w-0 flex-1 overflow-y-auto"
        id="main-content"
        // A new page starts at its top.
        key={activeDestination}
        ref={mainRef}
        tabIndex={-1}
      >
        <div
          className={cn(
            libraryPage === 'lesson'
              ? 'flex min-h-full flex-col'
              : libraryPage === 'add'
                ? 'mx-auto flex min-h-full w-full max-w-[1440px] flex-col tablet:px-8 tablet:pb-8 desktop:px-12'
              : isInRound
                ? 'mx-auto flex min-h-full w-full max-w-[1440px] flex-col px-3 pb-3 tablet:px-8 tablet:pb-8 desktop:px-12 tall:h-full'
                : cn(
                    'mx-auto w-full max-w-[1440px] px-5 pb-10 pt-5 tablet:px-8 tablet:pt-1 desktop:px-12',
                    // On a phone these pages are one sheet, without a desk around it.
                    (activeDestination === 'library' || activeDestination === 'settings') &&
                      'max-tablet:flex max-tablet:min-h-full max-tablet:flex-col max-tablet:p-0',
                  ),
          )}
        >
          {!ready ? (
            <div className="sheet after-a-moment h-[60vh]" />
          ) : activeDestination === 'dashboard' ? (
            <HomeDashboardScreen
              onAddLesson={addLesson}
              onDueCountChange={setReviewDueCount}
              onRead={openLesson}
              onShowMeaning={(openCardId) => goTo('review', { openCardId })}
            />
          ) : activeDestination === 'library' ? (
            <ContentLibraryScreen
              autoOpenContentItemId={firstStep.openLessonId ?? null}
              onPageChange={setLibraryPage}
              startsWithAdd={firstStep.isAddingLesson === true}
            />
          ) : activeDestination === 'review' ? (
            <ReviewScreen
              firstOpenCardId={firstStep.openCardId ?? null}
              onAddLesson={addLesson}
              onDueCountChange={setReviewDueCount}
              onRead={openLesson}
              onRoundOpenChange={setIsRoundOpen}
              onStop={() => goTo('dashboard')}
            />
          ) : (
            <ThemeSettings />
          )}
        </div>
      </main>
    </div>
  )
}
