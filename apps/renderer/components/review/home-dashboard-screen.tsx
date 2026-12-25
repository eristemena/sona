'use client'

import { getSourceLabel } from '../../lib/content-library-filters'
import { useHomeDashboard } from '../../lib/use-home-dashboard'
import { usePageTitle } from '../../lib/use-page-title'
import { Button } from '../ui/button'
import { LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { WeeklyActivityChart } from './weekly-activity-chart'

interface HomeDashboardScreenProps {
  onStartReview: () => void
  onContinueReading: (contentItemId: string) => void
  onOpenLibrary: () => void
}

const SHEET = 'sheet px-5 py-7 tablet:px-10 tablet:py-9'

export function HomeDashboardScreen({
  onContinueReading,
  onOpenLibrary,
  onStartReview,
}: HomeDashboardScreenProps) {
  const { snapshot, isLoading, errorMessage, reload } = useHomeDashboard()
  usePageTitle('Today')

  if (errorMessage) {
    return (
      <section className={SHEET}>
        <h1 className="title mb-5">Today</h1>
        <LoadError message={errorMessage} onRetry={() => void reload()} />
      </section>
    )
  }

  if (isLoading || !snapshot) {
    return <Loading className="sheet h-[60vh]" />
  }

  const { resumeContext, streakDays, todayDueCount } = snapshot
  const hasWeeklyActivity = snapshot.weeklyActivity.some((point) => point.cardsReviewed > 0)
  // One main button: what makes sense to do next.
  const mainAction = todayDueCount > 0 ? 'review' : resumeContext ? 'read' : 'library'
  const look = (action: typeof mainAction) =>
    action === mainAction ? ({ variant: 'primary' } as const) : ({ className: 'min-h-[54px]' } as const)

  return (
    <div className="grid gap-4 tablet:gap-6 desktop:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className={`${SHEET} desktop:col-span-2`}>
        <h1 className="title">
          {todayDueCount === 0
            ? 'No words to review now.'
            : todayDueCount === 1
              ? '1 card is ready for review.'
              : `${todayDueCount} cards are ready for review.`}
        </h1>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={onStartReview} {...look('review')}>
            Start review
          </Button>
          {resumeContext ? (
            <Button onClick={() => onContinueReading(resumeContext.contentItemId)} {...look('read')}>
              Continue reading
            </Button>
          ) : null}
          <Button onClick={onOpenLibrary} {...look('library')}>
            Open library
          </Button>
        </div>
        <p className="mt-7 text-(--soft)">
          Daily goal: {snapshot.dailyGoal} cards. {streakDays} {streakDays === 1 ? 'day' : 'days'} in a row.
        </p>
      </section>

      <section className={`${SHEET} self-start`}>
        <h2 className="section-title mb-5">The last 7 days</h2>
        {hasWeeklyActivity ? (
          <WeeklyActivityChart points={snapshot.weeklyActivity} />
        ) : (
          <p className="text-(--soft)">No reviews in these 7 days. They show here after your next card.</p>
        )}
      </section>

      <div className="grid content-start gap-4 tablet:gap-6">
        <section className={SHEET}>
          <h2 className="section-title mb-4">Newest words</h2>
          {snapshot.recentVocabulary.length > 0 ? (
            <ul>
              {snapshot.recentVocabulary.map((item) => (
                <li
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-(--gridlo) py-3"
                  key={item.reviewCardId}
                >
                  <span className="font-ko text-[22px]" lang="ko">
                    {item.surface}
                  </span>
                  <span className="text-(--soft)">{item.meaning ?? 'No meaning yet.'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-(--soft)">Words that you add while reading show here.</p>
          )}
        </section>

        <section className={SHEET}>
          <h2 className="section-title mb-4">Or keep reading</h2>
          {resumeContext ? (
            <>
              <p className="lesson-name">{resumeContext.title}</p>
              <p className="mt-1 text-(--soft)">{getSourceLabel(resumeContext.provenanceLabel)}</p>
              <Button className="mt-5" onClick={() => onContinueReading(resumeContext.contentItemId)}>
                Continue
              </Button>
            </>
          ) : (
            <p className="text-(--soft)">Open a lesson in the Library. Your place in it shows here.</p>
          )}
        </section>
      </div>
    </div>
  )
}
