import { Volume2 } from 'lucide-react'
import { memo, useMemo, type MouseEvent, type ReactNode } from 'react'

import type { ReadingBlock } from '@sona/domain/content'
import { hasKorean } from '@sona/domain/content/korean-text'

import { findWords, splitRowIntoWords, splitSentence, type LessonWord } from '../../lib/lesson-words'
import { layOutSquares, squareStyle, type Square } from '../../lib/text-squares'
import type { LookupTarget } from '../../lib/use-word-lookup'
import { cn } from '../../lib/utils'
import { PenLine } from '../ui/pen-line'
import { RedCircle } from '../ui/red-circle'

interface LessonSentenceProps {
  block: ReadingBlock
  columns: number
  inSquares: boolean
  isCurrent: boolean
  number: number
  onChoose: (blockId: string, shouldPlay: boolean) => void
  onOpenWord: (word: LookupTarget) => void
  size: number
  /** The word that the voice says now. */
  spokenTokenIndex: number | null
  /** The word of the note. */
  tappedTokenIndex: number | null
}

/** The word belongs to a card of this lesson, also with another ending. */
const isCardWord = (block: ReadingBlock, word: LessonWord) => block.cardWords?.includes(word.text) ?? false

/** One sentence of a lesson. Only a sentence that changed is drawn again: a long lesson has thousands of squares. */
export const LessonSentence = memo(function LessonSentence(props: LessonSentenceProps) {
  const { block, inSquares, isCurrent, number, onChoose } = props
  const words = useMemo(() => findWords(block), [block])

  return (
    <div
      aria-current={isCurrent || undefined}
      className={cn('flex max-tablet:mb-1', isCurrent ? 'text-(--ink)' : 'text-(--dim)')}
      data-block-id={block.id}
      data-sentence={block.korean}
      data-starts-paragraph={block.startsParagraph}
      onClick={() => {
        if (window.getSelection()?.isCollapsed !== false) {
          onChoose(block.id, false)
        }
      }}
    >
      {/* The text is one Tab stop. With the keyboard, the squares of the audio bar go to a sentence. */}
      <button
        aria-label={`Play sentence ${number}`}
        className={cn(
          'relative hidden w-[62px] shrink-0 select-none items-center gap-2 self-start font-semibold tablet:flex',
          // The space between two rows belongs to the button too.
          inSquares ? 'h-[41px] before:absolute before:inset-x-0 before:-inset-y-[5px]' : 'h-[54px]',
          isCurrent ? 'text-(--red)' : 'text-(--soft) hover:text-(--ink)',
        )}
        onClick={(event) => {
          event.stopPropagation()
          onChoose(block.id, true)
        }}
        tabIndex={-1}
        type="button"
      >
        {number}
        {isCurrent ? <Volume2 aria-hidden="true" className="size-[18px]" /> : null}
      </button>
      {inSquares && hasKorean(block.korean) ? (
        <SquareText {...props} words={words} />
      ) : (
        <LineText {...props} words={words} />
      )}
    </div>
  )
})

interface TextProps extends LessonSentenceProps {
  words: LessonWord[]
}

function SquareText(props: TextProps) {
  const { block, columns, isCurrent, size, spokenTokenIndex, tappedTokenIndex, words } = props
  const rows = useMemo(
    () => layOutSquares(block.korean, columns, true).map((row) => splitRowIntoWords(row, block.korean, words)),
    [block.korean, columns, words],
  )

  return (
    <p className="shrink-0 text-[0px] leading-none" lang="ko" style={{ width: columns * (size - 1) + 1 }}>
      {rows.map((row, rowIndex) =>
        row.map(({ isWord, squares, word }, partIndex) => {
          const key = `${rowIndex}-${partIndex}`
          if (!isWord || !word) {
            return (
              <SignOrSpace {...props} key={key} word={word}>
                {squares.map((square, index) => renderSquare(square, index, false))}
              </SignOrSpace>
            )
          }

          const isSpoken = spokenTokenIndex === word.tokenIndex
          return (
            <Word
              {...props}
              // A word that is longer than a row is still one button.
              isRest={squares[0]!.start !== word.start}
              key={key}
              word={word}
            >
              {squares.map((square, index) => renderSquare(square, index, isSpoken))}
              {tappedTokenIndex === word.tokenIndex ? (
                <RedCircle
                  className="-top-2 left-[-9px] w-[calc(100%+19px)]"
                  style={{ height: size + 16 }}
                />
              ) : isCardWord(block, word) ? (
                <PenLine className="left-0.5 h-2 w-[calc(100%-3px)]" style={{ top: size + 1 }} />
              ) : null}
            </Word>
          )
        }),
      )}
    </p>
  )

  // They stand in one line of text, so they can be marked like text.
  function renderSquare(square: Square, index: number, isSpoken: boolean) {
    const { start, text } = square
    return (
      <span
        aria-hidden="true"
        className={cn(
          // The window decides about the space between the rows. On a computer a square can be as small as on a phone.
          'mb-2 -mr-px inline-block whitespace-pre border text-center align-top font-ko font-bold tablet:mb-[11px]',
          isSpoken
            ? 'relative border-(--hlb) bg-(--hl) text-(--on-hl)'
            : isCurrent
              ? 'border-(--grid)'
              : 'border-(--gridlo)',
        )}
        data-start={start === -1 ? undefined : start}
        key={index}
        style={squareStyle(square, size)}
      >
        {text}
      </span>
    )
  }
}

function LineText(props: TextProps) {
  const { block, isCurrent, spokenTokenIndex, tappedTokenIndex, words } = props
  const parts = useMemo(() => splitSentence(block.korean, words), [block.korean, words])
  const korean = hasKorean(block.korean)

  return (
    <p
      className={cn(
        'min-w-0 flex-1 pb-1.5 font-ko text-[22px] leading-[1.75] tablet:text-[31px]',
        isCurrent && 'font-bold',
      )}
      lang={korean ? 'ko' : 'en'}
    >
      {parts.map((part, index) => {
        if (part.kind === 'rest') {
          return part.word ? (
            <SignOrSpace {...props} isAfterCircle={isAfterTapped(index)} key={part.start} word={part.word}>
              {part.text}
            </SignOrSpace>
          ) : (
            <span className="whitespace-pre-wrap [word-spacing:5px] tablet:[word-spacing:2.5px]" key={part.start}>
              {part.text}
            </span>
          )
        }

        const { word } = part
        return (
          <Word
            {...props}
            className={cn(
              '-mx-[3px] max-w-full border px-[3px] align-baseline leading-[1.45]',
              spokenTokenIndex === word.tokenIndex
                ? 'border-(--hlb) bg-(--hl) text-(--on-hl)'
                : 'border-transparent',
            )}
            key={word.start}
            word={word}
          >
            {word.text}
            {tappedTokenIndex === word.tokenIndex ? (
              <RedCircle className="-inset-x-[5px] w-[calc(100%+10px)]" />
            ) : isCardWord(block, word) ? (
              <PenLine
                className={cn(
                  'left-[3px] h-[7px] w-[calc(100%-6px)]',
                  // Lower, so it does not touch the yellow.
                  spokenTokenIndex === word.tokenIndex ? '-bottom-2 tablet:-bottom-[11px]' : '-bottom-0.5',
                )}
              />
            ) : null}
          </Word>
        )
      })}
    </p>
  )

  /** The circle must not touch the full stop. */
  function isAfterTapped(index: number) {
    const before = parts[index - 1]
    return before?.kind === 'word' && before.word.tokenIndex === tappedTokenIndex
  }
}

/**
 * One word is one button, with the whole word as its name. It is not a real `button`, because the text of a button
 * cannot be marked and copied.
 */
function Word({
  block,
  children,
  className,
  isRest = false,
  onOpenWord,
  spokenTokenIndex,
  word,
}: Pick<TextProps, 'block' | 'onOpenWord' | 'spokenTokenIndex'> & {
  children: ReactNode
  className?: string
  isRest?: boolean
  word: LessonWord
}) {
  return (
    <span
      className={cn(
        'relative inline-block cursor-pointer whitespace-normal align-top hover:text-(--red) focus-visible:z-10 focus-visible:outline-offset-1',
        className,
      )}
      data-highlighted={spokenTokenIndex === word.tokenIndex ? 'true' : undefined}
      onClick={(event) => openWord(event, block, word, onOpenWord)}
      {...(isRest
        ? { 'aria-hidden': true }
        : {
            'aria-label': isCardWord(block, word) ? `${word.text}, from your cards` : word.text,
            'data-token-index': word.tokenIndex,
            role: 'button',
            tabIndex: -1,
          })}
    >
      {children}
    </span>
  )
}

/** A sign is not a part of its word, but a click on it opens the word. */
function SignOrSpace({
  block,
  children,
  isAfterCircle = false,
  onOpenWord,
  word,
}: Pick<TextProps, 'block' | 'onOpenWord'> & { children: ReactNode; isAfterCircle?: boolean; word: LessonWord | null }) {
  return word ? (
    <span
      className={cn('cursor-pointer', isAfterCircle && 'relative left-[5px]')}
      onClick={(event) => openWord(event, block, word, onOpenWord)}
    >
      {children}
    </span>
  ) : (
    children
  )
}

function openWord(event: MouseEvent<HTMLElement>, block: ReadingBlock, word: LessonWord, onOpenWord: LessonSentenceProps['onOpenWord']) {
  event.stopPropagation()
  // Not after some text was marked with the mouse.
  if (event.detail > 0 && window.getSelection()?.isCollapsed === false) {
    return
  }

  const button = event.currentTarget
    .closest('[data-sentence]')
    ?.querySelector<HTMLElement>(`[data-token-index="${word.tokenIndex}"]`)
  button?.focus({ preventScroll: true })
  onOpenWord({
    anchorElement: button ?? event.currentTarget,
    blockId: block.id,
    sentenceContext: block.korean,
    token: word.text,
    tokenIndex: word.tokenIndex,
  })
}
