import { useEffect, useId, useRef, useState } from 'react'

import type { MeaningLanguage } from '@sona/domain/content/meaning-language'
import type { FoundLine } from '@sona/domain/content/word-search'
import type { LibraryLesson } from '@sona/domain/contracts/content-library'

import { lessonAddress } from '../../lib/address'
import { getKindLabel, getLineCountLabel } from '../../lib/content-library-filters'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { KoreanText, MarkedText } from '../ui/korean-text'
import { MeaningText } from '../ui/meaning-text'
import { PageLink } from '../ui/page-link'

/** With more lines, a button stands in the place of the others. */
const FIRST_LINES = 3
/** "1 more line" would be as high as that line. */
const MOST_WITHOUT_BUTTON = 4

const TITLE = 'border-b border-(--grid) pb-3.5 tablet:pb-[18px]'
const GROUP =
  'border-t border-(--gridlo) pb-2 pt-[13px] first-of-type:border-t-0 tablet:pb-2.5 tablet:pt-[17px] desktop:grid desktop:grid-cols-[400px_minmax(0,1fr)] desktop:pb-3 desktop:pt-[15px]'

/** The place of a row that was clicked. The name of a lesson is its line 0. */
export const rowKey = (lessonId: string, number: number) => `${number} ${lessonId}`

interface LineResultsProps {
  addedTexts: Map<string, string>
  /** Lessons stand above it. */
  isAfterLessons: boolean
  /** The row that the learner came back from. It gets the focus. */
  focus: string | null
  groups: Array<{ lesson: LibraryLesson; lines: FoundLine[] }>
  language: MeaningLanguage
  onFocused: () => void
  onOpen: (lessonId: string, number: number) => void
  onShowAll: (lessonId: string) => void
  /** The lessons with all their lines. */
  open: string[]
  /** What Sona looked for: one word, or two. */
  words: string[]
}

/** Every line with the word, under the name of its lesson. */
export function LineResults({
  addedTexts,
  focus,
  groups,
  isAfterLessons,
  language,
  onFocused,
  onOpen,
  onShowAll,
  open,
  words,
}: LineResultsProps) {
  const id = useId()
  const sectionRef = useRef<HTMLElement | null>(null)
  /** The first line that came with "9 more lines". */
  const [firstNew, setFirstNew] = useState<string | null>(null)
  const wanted = firstNew ?? focus
  const count = groups.reduce((sum, { lines }) => sum + lines.length, 0)

  useEffect(() => {
    if (wanted !== null) {
      sectionRef.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(wanted)}"]`)?.focus()
      setFirstNew(null)
      onFocused()
    }
  }, [onFocused, wanted])

  return (
    <section aria-labelledby={id} className={placeOf(isAfterLessons)} ref={sectionRef}>
      <h2 className={cn('section-title', TITLE)} id={id}>
        {getLineCountLabel(count)} with{' '}
        {words.map((word, index) => (
          <span key={word}>
            {index > 0 ? ' or ' : ''}
            <KoreanText>{word}</KoreanText>
          </span>
        ))}
      </h2>
      {groups.map(({ lesson, lines }) => {
        const isOpen = lines.length <= MOST_WITHOUT_BUTTON || open.includes(lesson.id)
        return (
          <div className={GROUP} key={lesson.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 desktop:block desktop:pr-8 desktop:pt-[9px]">
              <h3 className="min-w-0">
                <PageLink
                  // With the space around it, the name is high enough for a finger.
                  className="lesson-name relative after:absolute after:inset-x-0 after:-top-3.5 after:-bottom-1 hover:text-(--red)"
                  data-row={rowKey(lesson.id, 0)}
                  href={lessonAddress(lesson.id)}
                  onOpen={() => onOpen(lesson.id, 0)}
                >
                  <KoreanText>{lesson.title}</KoreanText>
                </PageLink>
              </h3>
              <p className="text-(--soft) max-tablet:text-[15px]">
                {getKindLabel(lesson)}, <span lang="ko">{lesson.difficultyBadge}</span>
                {addedTexts.has(lesson.id) ? `, ${addedTexts.get(lesson.id)}` : ''}
              </p>
            </div>
            <div className="max-tablet:mt-px desktop:min-w-0">
              <ul>
                {(isOpen ? lines : lines.slice(0, FIRST_LINES)).map((line) => (
                  <li key={line.number}>
                    <LineLink language={language} line={line} onOpen={() => onOpen(lesson.id, line.number)} />
                  </li>
                ))}
              </ul>
              {isOpen ? null : (
                <Button
                  className="-mb-1 tablet:ml-12"
                  onClick={() => {
                    setFirstNew(rowKey(lesson.id, lines[FIRST_LINES]!.number))
                    onShowAll(lesson.id)
                  }}
                  variant="more"
                >
                  {lines.length - FIRST_LINES} more lines
                </Button>
              )}
            </div>
          </div>
        )
      })}
    </section>
  )
}

const placeOf = (isAfterLessons: boolean) =>
  isAfterLessons ? 'pt-5 tablet:pt-10' : 'border-t border-(--grid) pt-[17px] tablet:pt-[27px]'

/** The whole row opens the lesson at this line. */
function LineLink({ language, line, onOpen }: { language: MeaningLanguage; line: FoundLine; onOpen: () => void }) {
  return (
    <PageLink
      className="group -mx-3 flex min-h-11 px-3 py-[7px] hover:bg-(--gridlo) focus-visible:outline-offset-0 tablet:py-[9px]"
      data-row={rowKey(line.lessonId, line.number)}
      href={lessonAddress(line.lessonId, line.number)}
      onOpen={onOpen}
    >
      <span className="w-12 shrink-0 pt-[7px] font-semibold text-(--soft) group-hover:text-(--ink) max-tablet:sr-only">
        <span className="sr-only">Line </span>
        {line.number}
      </span>{' '}
      <span className="min-w-0">
        <span className={cn('font-ko text-[20px] tablet:text-[22px]', line.times > 1 && 'mr-2 tablet:mr-2.5')} lang="ko">
          <MarkedText marks={line.marks} text={line.korean} />
        </span>{' '}
        {line.times > 1 ? (
          <span className="inline-block text-(--soft) group-hover:text-(--ink) max-tablet:text-[15px]">
            {line.times} times in this lesson
          </span>
        ) : null}{' '}
        {line.text ? (
          <span className="block text-(--soft) group-hover:text-(--ink) max-tablet:text-[15px]">
            <MeaningText language={language}>{line.text}</MeaningText>
          </span>
        ) : null}
      </span>
    </PageLink>
  )
}

/** The lines are on their way. */
export function EmptyLines({ isAfterLessons }: { isAfterLessons: boolean }) {
  return (
    <div className={cn('after-a-moment', placeOf(isAfterLessons))} role="status">
      <span className="sr-only">Loading</span>
      <div aria-hidden="true">
        <div className={cn(TITLE, 'border-(--gridlo)')}>
          <i className="my-1 block h-[22px] w-[min(70%,250px)] bg-(--gridlo) tablet:h-[27px]" />
        </div>
        {['w-[min(80%,300px)]', 'w-[min(90%,360px)]', 'w-[min(75%,280px)]'].map((width) => (
          <div className="flex border-t border-(--gridlo) py-[18px] first:border-t-0" key={width}>
            <i className="mr-[30px] mt-0.5 size-[18px] shrink-0 bg-(--gridlo) max-tablet:hidden" />
            <div className="flex-1">
              <i className={cn('block h-[22px] bg-(--gridlo)', width)} />
              <i className="mt-2.5 block h-3.5 w-[min(55%,210px)] bg-(--gridlo)" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
