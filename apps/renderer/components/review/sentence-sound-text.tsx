import type { useReviewSentenceAudio } from '../../lib/use-review-sentence-audio'
import { ErrorMessage } from '../ui/error-message'

export type SentenceSound = Pick<
  ReturnType<typeof useReviewSentenceAudio>,
  'canPlay' | 'failureMessage' | 'isSlow' | 'play'
>

/** Under the sentence: why there is no sound, or that it takes a moment. */
export function SentenceSoundText({ className, sound }: { className?: string; sound: SentenceSound }) {
  if (sound.failureMessage) {
    return (
      <ErrorMessage {...(className ? { className } : {})} help="You can still review.">
        {sound.failureMessage}
      </ErrorMessage>
    )
  }

  return sound.isSlow ? (
    <p className={className} role="status">
      <span className="text-(--soft)">Loading...</span>
    </p>
  ) : null
}
