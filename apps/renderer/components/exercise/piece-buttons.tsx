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
  // Very long forms on a low phone: the particles stand directly after the last word.
  const isOneGroup = isLow && fit.rows > 1
  const formsText = `The verb ${basicForm}, in one of three forms`

  return (
    <div className="pb-3.5 pt-3.5 max-tablet:mt-auto low:py-2.5 tablet:pb-5 tablet:pt-8 desktop:pt-[30px] desktop:[@media(max-height:819px)]:pt-5">
      <div className={isOneGroup ? ROW : 'grid gap-2 low:max-[389px]:gap-[7px] tablet:gap-3'}>
        {(['word', 'particle'] as const).map((kind) => (
          <div
            aria-label={kind === 'word' ? 'Words' : 'Particles'}
            className={isOneGroup ? 'contents' : ROW}
            key={kind}
            role="group"
          >
            {tray.map((piece, number) =>
              piece.kind === kind ? (
                <Piece isPlaced={line.includes(number)} key={number} kind={kind} number={number} onPlace={onPlace} text={piece.text} />
              ) : null,
            )}
          </div>
        ))}
      </div>
      <p aria-hidden="true" className="mb-1.5 mt-3.5 text-[15px] text-(--soft) low:hidden tablet:mt-[22px] [&_[lang=ko]]:font-bold [&_[lang=ko]]:text-(--ink)">
        <KoreanText>{formsText}</KoreanText>
      </p>
      <div aria-label={formsText} className={cn(ROW, 'low:mt-2 low:max-[389px]:mt-[7px]')} role="group">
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
