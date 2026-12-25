'use client'

import { useEffect, useRef, useState } from 'react'

import { useActiveDestination } from '../../lib/use-active-destination'
import { useShellBootstrap } from '../../lib/use-shell-bootstrap'
import { cn } from '../../lib/utils'
import { ContentLibraryScreen } from '../library/content-library-screen'
import { HomeDashboardScreen } from '../review/home-dashboard-screen'
import { ReviewScreen } from '../review/review-screen'
import { ThemeSettings } from '../settings/theme-settings'
import { MainMenu } from './main-menu'

export function AppShell() {
  const { ready, state } = useShellBootstrap()
  const { activeDestination, setActiveDestination } = useActiveDestination()
  const [reviewDueCount, setReviewDueCount] = useState<number | null>(null)
  const [pendingResumeContentItemId, setPendingResumeContentItemId] = useState<string | null>(null)
  /** A lesson uses the full page. It has its own way back. */
  const [isLessonOpen, setIsLessonOpen] = useState(false)
  const mainRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (isLessonOpen && mainRef.current) {
      mainRef.current.scrollTop = 0
    }
  }, [isLessonOpen])

  useEffect(() => {
    setActiveDestination(state.defaultDestination)
  }, [setActiveDestination, state.defaultDestination])

  useEffect(() => {
    if (!ready || typeof window.sona?.review === 'undefined') {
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
  }, [activeDestination, ready])

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <a className="skip-link" href="#main-content">
        Go to the content
      </a>
      {isLessonOpen ? null : (
        <MainMenu
          activeDestination={activeDestination}
          navigation={state.navigation}
          onSelect={setActiveDestination}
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
              : 'mx-auto w-full max-w-[1440px] px-5 pb-10 pt-5 tablet:px-8 tablet:pt-1 desktop:px-12',
          )}
        >
          {!ready ? (
            <div className="sheet after-a-moment h-[60vh]" />
          ) : activeDestination === 'dashboard' ? (
            <HomeDashboardScreen
              onContinueReading={(contentItemId) => {
                setPendingResumeContentItemId(contentItemId)
                setActiveDestination('library')
              }}
              onOpenLibrary={() => setActiveDestination('library')}
              onStartReview={() => setActiveDestination('review')}
            />
          ) : activeDestination === 'library' ? (
            <ContentLibraryScreen
              autoOpenContentItemId={pendingResumeContentItemId}
              onAutoOpenHandled={() => setPendingResumeContentItemId(null)}
              onLessonOpenChange={setIsLessonOpen}
            />
          ) : activeDestination === 'review' ? (
            <ReviewScreen />
          ) : (
            <ThemeSettings />
          )}
        </div>
      </main>
    </div>
  )
}
