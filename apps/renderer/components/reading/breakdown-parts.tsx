import type { ReactNode, Ref } from 'react'

import {
  splitStep,
  type Breakdown,
  type BreakdownRow,
  type BreakdownVerb,
  type KoreanPart,
  type Piece,
} from '@sona/domain/content/breakdown'
import { hasKorean } from '@sona/domain/content/korean-text'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import { squareStyle, toSquares } from '../../lib/text-squares'
import { cn } from '../../lib/utils'
import { MeaningText } from '../ui/meaning-text'

/** The left column. A word that is wider makes only its own row wider, and is never cut. */
const WORD_WIDTH = 'w-min [overflow-wrap:break-word] min-w-[clamp(104px,calc(40vw-24px),132px)] max-w-full'
/** Three columns, only where the sheet is wide. In Reading that ends at 1200 px, where the note stands beside the text. */
const COLUMNS = {
  untilDesktop: {
    row: 'tablet:max-desktop:grid tablet:max-desktop:grid-cols-[minmax(150px,min-content)_minmax(200px,max-content)_1fr] tablet:max-desktop:gap-[18px]',
    word: 'tablet:max-desktop:w-auto tablet:max-desktop:min-w-0 desktop:min-w-[146px]',
  },
  always: {
    row: 'tablet:grid tablet:grid-cols-[minmax(150px,min-content)_minmax(200px,max-content)_1fr] tablet:gap-[18px]',
    word: 'tablet:w-auto tablet:min-w-0',
  },
}
/** Korean inside a sentence. */
const KOREAN_INSIDE = '[&_[lang=ko]]:font-ko [&_[lang=ko]]:font-bold'

const NO_KOREAN = { 'left-out': 'left out', 'not-there': 'not there' }

/** One row for each word of the meaning, in the order of the meaning. */
export function BreakdownRows({ isWide, language, rows }: { isWide: boolean; language: MeaningLanguage; rows: BreakdownRow[] }) {
  const columns = COLUMNS[isWide ? 'always' : 'untilDesktop']
  // The roles stay said, because some browsers forget a table when CSS gives it another form.
  return (
    <table aria-label="How the line is built" className="block" role="table">
      <thead className="sr-only" role="rowgroup">
        <tr role="row">
          {['Meaning', 'Korean', 'Why'].map((title) => (
            <th key={title} role="columnheader" scope="col">
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block" role="rowgroup">
        {rows.map(({ isInMeaning, korean, meaning, missing, reason }, index) => (
          <tr
            className={cn(
              'flex flex-wrap items-center gap-x-3.5 gap-y-[3px] border-t border-(--gridlo) pb-[11px] pt-2.5',
              columns.row,
            )}
            key={index}
            role="row"
          >
            <td
              className={cn(
                'pen p-0 text-[28px] leading-[1.02]',
                WORD_WIDTH,
                columns.word,
                !isInMeaning && 'text-(--soft)',
              )}
              role="cell"
            >
              <MeaningText language={language}>{isInMeaning ? meaning : `(${meaning})`}</MeaningText>
            </td>
            <td className="flex flex-wrap items-center gap-x-[18px] gap-y-[5px] p-0" role="cell">
              {missing ? (
                <span className="text-(--soft)">{NO_KOREAN[missing]}</span>
              ) : (
                korean.map((part, partIndex) => <KoreanSquares key={partIndex} part={part} />)
              )}
            </td>
            <td className={cn('min-w-0 basis-full p-0', KOREAN_INSIDE)} role="cell">
              <MeaningText language={language}>{reason}</MeaningText>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** An English word in a line is not said as Korean. */
const languageOf = (text: string) => (hasKorean(text) ? 'ko' : undefined)

/** One word in squares. A particle and an ending have a tint. A screen reader hears whole pieces, not squares. */
function KoreanSquares({ part }: { part: KoreanPart }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-[5px] gap-y-[5px]">
      <span className="sr-only">
        {part.pieces.map(({ kind, text }, index) => (
          <span key={index}>
            <span lang={languageOf(text)}>{text}</span>
            {kind === 'word' ? ' ' : ` ${kind} `}
          </span>
        ))}
      </span>
      {part.pieces.flatMap(({ kind, text }, index) =>
        // Some endings have two words, such as 지 않.
        text.split(' ').map((word, wordIndex) => <Squares key={`${index}-${wordIndex}`} kind={kind} text={word} />),
      )}
    </span>
  )
}

function Squares({ kind, text }: Piece) {
  return (
    <span aria-hidden="true" className="inline-flex flex-wrap pr-px" data-piece={kind} lang={languageOf(text)}>
      {toSquares(text).map((square, index) => (
        <span
          className={cn(
            '-mr-px whitespace-pre border border-(--grid) text-center font-ko font-bold',
            kind !== 'word' && 'bg-(--gridlo)',
          )}
          key={index}
          style={squareStyle(square, 30, 2 / 3)}
        >
          {square.text}
        </span>
      ))}
    </span>
  )
}

/** From the form in a dictionary to the form in the line, one row for each verb. */
export function VerbSteps({ verbs }: { verbs: Breakdown['verbs'] }) {
  return verbs.length === 0 ? null : (
    <BreakdownPart>
      <h3 className="font-semibold">{titleOf(verbs)}</h3>
      {verbs.map(({ steps }, index) => (
        <ol
          className="flex flex-wrap items-center gap-x-[9px] font-ko text-[21px] font-bold leading-[1.75]"
          key={index}
        >
          {steps.map(({ form }, stepIndex) => {
            const [same, added] = splitStep(steps[stepIndex - 1]?.form ?? null, form)
            return (
              <li className="whitespace-nowrap" key={stepIndex}>
                <span lang="ko">
                  {same}
                  {added ? (
                    <span className="ml-px bg-(--gridlo) px-0.5 py-px" data-new>
                      {added}
                    </span>
                  ) : null}
                </span>
                {stepIndex < steps.length - 1 ? (
                  <span aria-hidden="true" className="ml-[9px] font-normal text-(--soft)">
                    →
                  </span>
                ) : null}
              </li>
            )
          })}
        </ol>
      ))}
    </BreakdownPart>
  )
}

function titleOf(verbs: BreakdownVerb[]): string {
  const isOne = verbs.length === 1
  const kinds = new Set(verbs.map(({ kind }) => kind))
  const [kind] = kinds
  return kinds.size > 1 ? 'How the words are made' : `How the ${kind}${isOne ? ' is' : 's are'} made`
}

export function BreakdownNote({ children, language }: { children: string; language: MeaningLanguage }) {
  return (
    <BreakdownPart>
      <p className={KOREAN_INSIDE}>
        <MeaningText language={language}>{children}</MeaningText>
      </p>
    </BreakdownPart>
  )
}

export function BreakdownPart({
  children,
  className,
  ref,
}: {
  children: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
}) {
  return (
    <div className={cn('border-t border-(--gridlo) py-3', className)} ref={ref}>
      {children}
    </div>
  )
}
