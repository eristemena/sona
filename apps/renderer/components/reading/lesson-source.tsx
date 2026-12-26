import { ExternalLink } from 'lucide-react'

import type { getLessonSource } from '../../lib/content-library-filters'
import { KoreanText } from '../ui/korean-text'

interface LessonSourceProps {
  className?: string
  source: ReturnType<typeof getLessonSource>
}

/** Where the text of a lesson comes from. */
export function LessonSource({ className, source }: LessonSourceProps) {
  return (
    <div className={className}>
      <p className="text-(--soft)">
        <KoreanText>{source.text}</KoreanText>
      </p>
      {source.url ? (
        <a
          className="flex w-fit max-w-full items-start gap-2 hover:text-(--red)"
          href={source.url}
          rel="noreferrer"
          target="_blank"
          title={source.url}
        >
          <span className="line-clamp-2 break-all underline underline-offset-4">
            {source.url.replace(/^https?:\/\//, '')}
          </span>
          <ExternalLink aria-hidden="true" className="mt-1 size-4 shrink-0" />
        </a>
      ) : null}
    </div>
  )
}
