import { Fragment, useCallback, useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

import type { ReadingBlock } from '@sona/domain/content'

import { copySentences } from '../../lib/copy-sentences'
import { fitLessonSquares } from '../../lib/text-squares'
import { useFreeWidth } from '../../lib/use-free-width'
import type { LookupTarget } from '../../lib/use-word-lookup'
import { LessonSentence } from './lesson-sentence'

interface LessonTextProps {
  blocks: ReadingBlock[]
  children?: ReactNode
  /** So many pixels at the bottom are under the word note. */
  coveredHeight: number
  currentBlockId: string | null
  inSquares: boolean
  /** The lesson was opened at this line, so it stands in the middle. */
  isLook: boolean
  /** The note shows what the current line means. */
  isMeaningOpen: boolean
  onChoose: (blockId: string, shouldPlay: boolean) => void
  onOpenWord: (word: LookupTarget) => void
  spokenTokenIndex: number | null
  tappedWord: LookupTarget | null
}

const WORDS = '[data-token-index]'
/** So much air stays between the note and what must be visible. */
const EDGE = 24

export function LessonText({
  blocks,
  children,
  coveredHeight,
  currentBlockId,
  inSquares,
  isLook,
  isMeaningOpen,
  onChoose,
  onOpenWord,
  spokenTokenIndex,
  tappedWord,
}: LessonTextProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const [widthRef, width] = useFreeWidth<HTMLDivElement>()
  const { columns, size } = fitLessonSquares(width)
  const isScrolledByHand = useRef(false)
  const isFirstScroll = useRef(true)

  // The sentences keep the same functions, so only the ones that changed are drawn again.
  const handlers = useRef({ onChoose, onOpenWord })
  useEffect(() => {
    handlers.current = { onChoose, onOpenWord }
  })
  const choose = useCallback<typeof onChoose>((blockId, shouldPlay) => handlers.current.onChoose(blockId, shouldPlay), [])
  const openWord = useCallback<typeof onOpenWord>((word) => handlers.current.onOpenWord(word), [])

  const findSentence = (blockId: string | null) =>
    blockId ? scrollerRef.current?.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(blockId)}"]`) : null

  useEffect(() => {
    isScrolledByHand.current = false
  }, [columns, currentBlockId, inSquares])

  // Keeps the current sentence in the middle half of the screen.
  useEffect(() => {
    const scroller = scrollerRef.current
    const sentence = findSentence(currentBlockId)
    if (!scroller || !sentence || isScrolledByHand.current) {
      return
    }

    const height = scroller.clientHeight - coveredHeight
    // A very long sentence does not fit. Then the spoken word is what counts.
    const spoken = sentence.offsetHeight > height / 2 ? sentence.querySelector<HTMLElement>('[data-highlighted]') : null
    const area = scroller.getBoundingClientRect()
    const { bottom, top } = (spoken ?? sentence).getBoundingClientRect()
    if (isLook) {
      scroller.scrollTo?.({
        top: scroller.scrollTop + top - area.top - Math.max(EDGE, (height - sentence.offsetHeight) / 2),
        behavior: 'instant',
      })
    } else if (top - area.top < height / 4 || bottom - area.top > (height * 3) / 4) {
      scroller.scrollTo?.({
        top: scroller.scrollTop + top - area.top - height / 4,
        behavior: isFirstScroll.current ? 'instant' : 'auto',
      })
    }
    isFirstScroll.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, currentBlockId, inSquares, spokenTokenIndex])

  // The word of the note is never under the note.
  useEffect(() => {
    const scroller = scrollerRef.current
    if (scroller && tappedWord && coveredHeight > 0) {
      const visibleBottom = scroller.getBoundingClientRect().bottom - coveredHeight - EDGE
      const hidden = tappedWord.anchorElement.getBoundingClientRect().bottom - visibleBottom
      if (hidden > 0) {
        scroller.scrollBy?.({ top: hidden })
      }
    }
  }, [coveredHeight, tappedWord])

  // The line whose meaning shows is never under the note, or out of view. Of a very long line, the start counts.
  useEffect(() => {
    const scroller = scrollerRef.current
    const sentence = isMeaningOpen && coveredHeight > 0 ? findSentence(currentBlockId) : null
    if (scroller && sentence) {
      const area = scroller.getBoundingClientRect()
      const { bottom, top } = sentence.getBoundingClientRect()
      const above = top - area.top - EDGE
      const below = Math.min(bottom - (area.bottom - coveredHeight - EDGE), above)
      if (above < 0 || below > 0) {
        scroller.scrollBy?.({ top: above < 0 ? above : below })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coveredHeight, currentBlockId, isMeaningOpen])

  function setTabStop(word: HTMLElement | null | undefined) {
    if (word) {
      scrollerRef.current?.querySelectorAll<HTMLElement>(`${WORDS}[tabindex="0"]`).forEach((other) => (other.tabIndex = -1))
      word.tabIndex = 0
    }
  }

  // The whole text is one Tab stop: the word that was used last, or the start of the current sentence.
  useEffect(() => {
    const scroller = scrollerRef.current
    const isInUse = scroller?.contains(document.activeElement) && document.activeElement?.matches(`${WORDS}[tabindex="0"]`)
    if (!isInUse) {
      setTabStop(findSentence(currentBlockId)?.querySelector<HTMLElement>(WORDS) ?? scroller?.querySelector<HTMLElement>(WORDS))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks, columns, currentBlockId, inSquares])

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const word = (event.target as HTMLElement).closest<HTMLElement>(WORDS)
    if (!word) {
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      word.click()
      return
    }

    const all = (selector: string) => [...event.currentTarget.querySelectorAll<HTMLElement>(selector)]
    let next: HTMLElement | null | undefined
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const words = all(WORDS)
      next = words[words.indexOf(word) + (event.key === 'ArrowRight' ? 1 : -1)]
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const sentences = all('[data-block-id]').filter((sentence) => sentence.querySelector(WORDS))
      const index = sentences.indexOf(word.closest<HTMLElement>('[data-block-id]')!)
      next = sentences[index + (event.key === 'ArrowDown' ? 1 : -1)]?.querySelector<HTMLElement>(WORDS)
    } else {
      return
    }

    event.preventDefault()
    next?.focus()
  }

  const markHandScroll = () => {
    isScrolledByHand.current = true
  }

  return (
    <div
      // Without the free room, a scroll bar makes the squares smaller, then it goes away again, and the page shakes.
      className="min-w-0 overflow-y-auto [scrollbar-gutter:stable] pt-2.5 motion-safe:scroll-smooth max-desktop:flex-1 tablet:pt-[26px]"
      onTouchMove={markHandScroll}
      onWheel={markHandScroll}
      ref={scrollerRef}
      style={{ scrollPaddingBlock: 40, paddingBottom: coveredHeight + 40 }}
    >
      <div className="px-3.5 tablet:px-8 desktop:pl-6 desktop:pr-4 min-[1440px]:pl-10">
        {children}
        <div className="tablet:ml-[62px]" ref={widthRef} />
        <div
          aria-label="Lesson text"
          onCopy={copySentences}
          onFocus={(event) => setTabStop((event.target as HTMLElement).closest<HTMLElement>(WORDS))}
          onKeyDown={onKeyDown}
          role="group"
        >
          {blocks.map((block, index) => {
            const isCurrent = block.id === currentBlockId
            return (
              <Fragment key={block.id}>
                {/* Outside the sentence, so a tap does nothing and the sentence is found at its own place. */}
                {block.startsParagraph ? (
                  <div
                    aria-hidden="true"
                    className={inSquares ? 'h-[45px] tablet:h-[52px]' : 'h-7 tablet:h-10'}
                    data-space=""
                  />
                ) : null}
                <LessonSentence
                  block={block}
                  columns={columns}
                  inSquares={inSquares}
                  isCurrent={isCurrent}
                  number={index + 1}
                  onChoose={choose}
                  onOpenWord={openWord}
                  size={size}
                  spokenTokenIndex={isCurrent ? spokenTokenIndex : null}
                  tappedTokenIndex={tappedWord?.blockId === block.id ? tappedWord.tokenIndex : null}
                />
              </Fragment>
            )
          })}
        </div>
      </div>
    </div>
  )
}
