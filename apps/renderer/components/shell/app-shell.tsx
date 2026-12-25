'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { NavigationDestinationId } from '@sona/domain/contracts/shell-bootstrap'

import { useActiveDestination } from '../../lib/use-active-destination'
import { useShellBootstrap } from '../../lib/use-shell-bootstrap'
import { cn } from '../../lib/utils'
import { ContentLibraryScreen } from '../library/content-library-screen'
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
  /** A lesson uses the full page. It has its own way back. */
  const [isLessonOpen, setIsLessonOpen] = useState(false)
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
  const clearFirstStep = useCallback(() => setFirstStep({}), [])
  const openLesson = (openLessonId: string) => goTo('library', { openLessonId })
  const addLesson = () => goTo('library', { isAddingLesson: true })

  useEffect(() => {
    if (isLessonOpen && mainRef.current) {
      mainRef.current.scrollTop = 0
    }
  }, [isLessonOpen])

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
      {isLessonOpen || isInRound ? null : (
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
            isLessonOpen
              ? 'flex min-h-full flex-col'
              : isInRound
                ? 'mx-auto flex min-h-full w-full max-w-[1440px] flex-col px-3 pb-3 tablet:px-8 tablet:pb-8 desktop:px-12 tall:h-full'
                : 'mx-auto w-full max-w-[1440px] px-5 pb-10 pt-5 tablet:px-8 tablet:pt-1 desktop:px-12',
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
              onAutoOpenHandled={clearFirstStep}
              onLessonOpenChange={setIsLessonOpen}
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
