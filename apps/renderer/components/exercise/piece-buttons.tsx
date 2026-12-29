import type { ReactNode } from 'react'

import type { LineToBuild } from '@sona/domain/content/exercise'

import type { Pieces } from '../../lib/exercise-pieces'
import { fitForms } from '../../lib/paper-rows'
import { useIsLowPhone, useIsPhone } from '../../lib/use-is-phone'
import { cn } from '../../lib/utils'
import { KeyHint } from '../ui/key-hint'
import { KoreanText } from '../ui/korean-text'

const BOX = cn(
  'inline-flex h-[46px] items-center justify-center gap-3 whitespace-nowrap rounded-[3px] border-[1.5px] px-[13px] font-ko text-[21px] font-bold leading-none',
  'low:h-11 tablet:h-14 tablet:px-[18px] tablet:text-[26px]',
)
/** A small phone needs smaller pieces. They are still 44 px high and wide. */
const PIECE = 'min-w-[46px] low:min-w-11 tablet:min-w-14 max-[389px]:px-[7px] max-[389px]:text-[19px]'
const ROW = 'flex flex-wrap gap-2 low:max-[389px]:gap-[7px] tablet:gap-3'

const ROWS = 'grid gap-2 low:max-[389px]:gap-[7px] tablet:gap-3 roomy:tablet:gap-4'
const LABEL = 'text-[15px] leading-[21px] text-(--soft) [&_[lang=ko]]:font-bold [&_[lang=ko]]:text-(--ink)'

const LABELS = { word: 'Words', particle: 'Particles, each one after a word. One is extra.' }
const SHORT_LABELS = { word: 'Words', particle: 'Particles, one extra' }

/** The words, the particles in their own row, and the three forms of the verb. Each one keeps its place and its key. */
export function PieceButtons({
  form,
  line: { basicForm, forms },
  onChoose,
  onPlace,
  pieces: { line, tray },
  width,
}: {
  form: string | null
  line: LineToBuild
  onChoose: (form: string) => void
  onPlace: (number: number) => void
  pieces: Pieces
  width: number
}) {
  const isPhone = useIsPhone()
  const isLow = useIsLowPhone()
  const fit = isPhone ? fitForms(forms, width) : { isSmall: false, rows: 1 }
  // Very long forms on a phone: labels above the rows would push the last form out of view.
  const isBehind = fit.rows > 1
  // On a low phone the particles also stand directly after the last word.
  const isOneGroup = isLow && isBehind

  return (
    <div className={cn('pb-3.5 pt-3.5 max-tablet:mt-auto low:py-2.5 tablet:py-5', !isBehind && 'roomy:max-tablet:pt-2')}>
      <div className={isOneGroup ? ROW : ROWS}>
        {(['word', 'particle'] as const).map((kind) => (
          <LabeledRow isBehind={isBehind} isOneGroup={isOneGroup} key={kind} label={LABELS[kind]} shortLabel={SHORT_LABELS[kind]}>
            {tray.map((piece, number) =>
              piece.kind === kind ? (
                <Piece isPlaced={line.includes(number)} key={number} kind={kind} number={number} onPlace={onPlace} text={piece.text} />
              ) : null,
            )}
          </LabeledRow>
        ))}
      </div>
      <div className={cn(ROWS, 'mt-2 low:max-[389px]:mt-[7px] tablet:mt-3 roomy:tablet:mt-4')}>
        <LabeledRow isBehind={isBehind} label={`The verb ${basicForm}, in one of three forms`}>
          {forms.map((text, index) => {
            const isChosen = text === form
            return (
              <button
                aria-pressed={isChosen}
                className={cn(
                  BOX,
                  'border-(--edge) max-tablet:px-2.5',
                  isChosen ? 'border-(--btn) bg-(--btn) text-(--btnt)' : 'bg-(--paper) hover:bg-(--gridlo)',
                  fit.isSmall && 'px-1.5 text-[17px] max-tablet:px-1.5',
                )}
                data-form={text}
                key={text}
                onClick={() => onChoose(text)}
                type="button"
              >
                <span className="hidden opacity-60 desktop:flex">
                  <KeyHint>{'ASD'[index]!}</KeyHint>
                </span>
                <span lang="ko">{text}</span>
              </button>
            )
          })}
        </LabeledRow>
      </div>
    </div>
  )
}

/** The label says what the row is. It stands above the row, or behind the last piece in a lower window, where it needs no height. */
function LabeledRow({
  children,
  isBehind,
  isOneGroup = false,
  label,
  shortLabel = label,
}: {
  children: ReactNode
  /** The label stands behind the last piece in a high window too. */
  isBehind: boolean
  /** This row goes on in the one before it. It has no place for a label. */
  isOneGroup?: boolean
  label: string
  shortLabel?: string
}) {
  const isPhone = useIsPhone()

  // The row has the same name, so a screen reader hears it once.
  return (
    <div className={isOneGroup ? 'contents' : undefined}>
      {isBehind ? null : (
        <p aria-hidden="true" className={cn(LABEL, 'mb-1 hidden roomy:block tablet:mb-1.5')}>
          <KoreanText>{label}</KoreanText>
        </p>
      )}
      <div aria-label={label} className={isOneGroup ? 'contents' : ROW} role="group">
        {children}
        {isOneGroup ? null : (
          // Without room behind the last piece, the text goes to a second row, which is cut off. The margin takes
          // back the gap of the row, so a full row stays one row.
          <span
            aria-hidden="true"
            className={cn(LABEL, '-ml-2 flex h-[21px] min-w-0 flex-1 flex-wrap self-center overflow-hidden tablet:-ml-3', !isBehind && 'roomy:hidden')}
          >
            <span className="h-full" />
            <span className="whitespace-nowrap pl-3 tablet:pl-4">
              <KoreanText>{isPhone ? shortLabel : label}</KoreanText>
            </span>
          </span>
        )}
      </div>
    </div>
  )
}

function Piece({
  isPlaced,
  kind,
  number,
  onPlace,
  text,
}: {
  isPlaced: boolean
  kind: 'word' | 'particle'
  number: number
  onPlace: (number: number) => void
  text: string
}) {
  const content = (
    <>
      <span className="hidden opacity-60 desktop:flex">
        <KeyHint>{String((number + 1) % 10)}</KeyHint>
      </span>
      <span>
        {kind === 'particle' ? <span className="sr-only">particle </span> : null}
        <span lang="ko">{text}</span>
      </span>
    </>
  )
  // It leaves its place empty, so the others do not move.
  return isPlaced ? (
    <span aria-hidden="true" className={cn(BOX, PIECE, 'border-dashed border-(--line) *:invisible')} data-tray={number} data-word={text}>
      {content}
    </span>
  ) : (
    <button
      className={cn(BOX, PIECE, 'border-(--edge)', kind === 'particle' ? 'bg-(--gridlo) hover:bg-(--paper)' : 'bg-(--paper) hover:bg-(--gridlo)')}
      data-tray={number}
      data-word={text}
      onClick={() => onPlace(number)}
      type="button"
    >
      {content}
    </button>
  )
}
