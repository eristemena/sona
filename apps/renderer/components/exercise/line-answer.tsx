'use client'

import { useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'

import type { LineWord } from '@sona/domain/content/build-line'
import type { CheckedLine } from '@sona/domain/content/exercise'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import { lessonAddress } from '../../lib/address'
import { useBreakdownKey } from '../../lib/use-exercise-keys'
import { useLineBreakdown } from '../../lib/use-line-breakdown'
import { cn } from '../../lib/utils'
import { LineBreakdown } from '../reading/line-breakdown'
import { KoreanText } from '../ui/korean-text'
import { MeaningText } from '../ui/meaning-text'
import type { Paper } from '../ui/paper-parts'
import { PAPER_ROWS } from './exercise-paper'
import { WrittenLine } from './written-line'

const LINE_ROWS = 'grid shrink-0 gap-y-2.5 low:max-[389px]:gap-y-2 desktop:gap-y-3.5'

interface LineAnswerProps {
  answer: CheckedLine
  language: MeaningLanguage
  meaning: string
  onMeaning: (meaning: string) => void
  onRead: (contentItemId: string) => void
  /** A button with the focus goes away. */
  onRemove: () => void
  paper: Paper
  scrollRef: RefObject<HTMLDivElement | null>
  spoken: LineWord | null
}

/** After "Check": the line of the lesson, the own line when it differs, what the parts say, and the way to more. */
export function LineAnswer({ answer, language, meaning, onMeaning, onRead, onRemove, paper, scrollRef, spoken }: LineAnswerProps) {
  const { blockId, breakdown: saved, contentItemId, forms, lesson, lessonTitle, missing, particles, yours } = answer
  const lessonRef = useRef<HTMLDivElement | null>(null)
  const blocks = useMemo(
    () => [{ id: blockId, korean: lesson.text, translation: meaning, ...(saved ? { breakdown: saved } : {}) }],
    // A newer meaning comes with its own breakdown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [answer],
  )
  const breakdown = useLineBreakdown(blocks, blockId, language, {
    note: { kind: 'text', text: meaning },
    setText: (_, text) => onMeaning(text),
    textOf: () => meaning,
  })
  const { isWanted, view } = breakdown
  const toggle = isWanted ? breakdown.close : breakdown.open
  useBreakdownKey(toggle)

  // The line of the lesson stands at the top then, so both of them are seen.
  const isOpen = view?.kind === 'open'
  useLayoutEffect(() => {
    const [sheet, line] = [scrollRef.current, lessonRef.current]
    if (isOpen && sheet && line) {
      sheet.scrollTop += line.getBoundingClientRect().top - sheet.getBoundingClientRect().top - 10
    }
  }, [isOpen, scrollRef])

  const single = { ...paper, rows: 1 }
  return (
    <>
      {yours ? (
        <>
          <LineName className="mt-1 tablet:mt-0">Your line</LineName>
          <WrittenLine className={LINE_ROWS} line={yours} name="yours" paper={single} />
          {missing?.kind === 'changes' ? (
            <NewMeaning
              isLong={Math.max(meaning.length, missing.newMeaning.length) > 45}
              language={language}
              text={missing.newMeaning}
            />
          ) : null}
        </>
      ) : null}
      <div ref={lessonRef}>
        {yours ? <LineName className="mt-4 desktop:mt-[22px]">In your lesson</LineName> : null}
        <WrittenLine className={yours ? LINE_ROWS : PAPER_ROWS} line={lesson} name="lesson" paper={yours ? single : paper} spoken={spoken} />
      </div>

      {forms.length > 0 ? (
        <PartList name="What the forms mean">
          {forms.map(({ form, means }) => (
            <PartRow key={form} korean={<span className={PART}>{form}</span>}>
              <span className="pen text-[28px] leading-[1.15] tablet:text-[34px]">
                <MeaningText language={language}>{means}</MeaningText>
              </span>
            </PartRow>
          ))}
        </PartList>
      ) : null}
      {particles.length > 0 ? (
        <PartList name="What the particles do">
          {particles.map(({ does, text }, index) => (
            <PartRow className="py-1" key={index} korean={<span className={`${PART} inline-block bg-(--gridlo) px-[7px] py-px`}>{text}</span>}>
              <span className="desktop:text-[17px]">
                <MeaningText language={language}>{does}</MeaningText>
              </span>
            </PartRow>
          ))}
        </PartList>
      ) : null}

      <div className="pb-4 pt-2.5 desktop:pt-3">
        {view ? (
          <LineBreakdown
            beside={<FromLesson contentItemId={contentItemId} onRead={onRead} title={lessonTitle} />}
            isJustThere={breakdown.isJustThere}
            isWide
            korean={lesson.text}
            language={language}
            onMakeAgain={() => void breakdown.makeAgain()}
            onRemove={onRemove}
            onToggle={toggle}
            remake={breakdown.remake}
            view={view}
            voiceText={null}
          />
        ) : null}
      </div>
    </>
  )
}

const PART = 'whitespace-nowrap font-ko text-[20px] font-bold leading-[1.3] tablet:text-[24px]'

export const LineName = ({ children, className }: { children: ReactNode; className: string }) => (
  <p className={`mb-1.5 text-[15px] font-semibold ${className}`}>{children}</p>
)

/** What the line of the learner says. It is never larger than the meaning at the top. */
function NewMeaning({ isLong, language, text }: { isLong: boolean; language: MeaningLanguage; text: string }) {
  return (
    <p
      className={cn('mt-2 text-[28px] leading-[1.1] max-[389px]:text-[26px] tablet:mt-2.5', !isLong && 'tablet:text-[34px]')}
      data-part="new-meaning"
    >
      {/* With the space in it, the text starts 10 px after the label. */}
      <span className="mr-1.5 text-[15px] text-(--soft)">{'Now it means '}</span>
      <span className="pen">
        <MeaningText language={language}>{text}</MeaningText>
      </span>
    </p>
  )
}

/** Korean on the left, and what it says on the right. */
const PartList = ({ children, name }: { children: ReactNode; name: string }) => (
  <ul aria-label={name} className="mt-3.5 grid grid-cols-[auto_1fr] gap-x-[22px] tablet:mt-6">
    {children}
  </ul>
)

const PartRow = ({ children, className, korean }: { children: ReactNode; className?: string; korean: ReactNode }) => (
  <li className={`col-span-2 grid grid-cols-subgrid items-center ${className ?? ''}`}>
    <span lang="ko">{korean}</span> {children}
  </li>
)

function FromLesson({ contentItemId, onRead, title }: { contentItemId: string; onRead: (contentItemId: string) => void; title: string }) {
  return (
    <p className="min-w-0 text-(--soft) desktop:text-[17px]">
      from{' '}
      <a
        className="-my-2.5 inline-block py-2.5 font-medium text-(--ink) underline decoration-1 underline-offset-4"
        href={lessonAddress(contentItemId)}
        onClick={(event) => {
          if (!event.metaKey && !event.ctrlKey && !event.shiftKey) {
            event.preventDefault()
            onRead(contentItemId)
          }
        }}
      >
        <KoreanText>{title}</KoreanText>
      </a>
    </p>
  )
}
