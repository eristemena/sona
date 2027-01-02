import { randomUUID } from 'node:crypto'

import type { RoundEnd } from '@sona/domain/content/review-card'
import type { SqliteContentLibraryRepository, StudySessionRecord } from '@sona/data/sqlite/content-library-repository'

export const toStudySession = ({ cardsReviewed, startedAt }: RoundEnd, endedAt: number): StudySessionRecord | null =>
  cardsReviewed > 0
    ? {
        id: randomUUID(),
        startedAt,
        endedAt,
        cardsReviewed,
        minutesStudied: Math.max(1, Math.round((endedAt - startedAt) / 60_000)),
        source: 'review-session',
      }
    : null

/**
 * The end of a round that does not come with a rating. It has the time of the last rating, so it never makes a study day.
 * Gives its id, or null when no card was rated since the start.
 */
export function saveRoundEnd(repository: SqliteContentLibraryRepository, end: RoundEnd): string | null {
  const endedAt = repository.getLastRatingTime(end.startedAt)
  const session = endedAt === null ? null : toStudySession(end, endedAt)
  if (session) {
    repository.saveStudySession(session)
  }
  return session?.id ?? null
}
