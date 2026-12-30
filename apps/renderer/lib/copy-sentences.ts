import type { ClipboardEvent } from 'react'

/**
 * Copies normal text from squares. A row that is full has no square for the space after it, so the text comes from the
 * sentence itself: `data-sentence` has the text, and `data-start` the place of each square in it. A space between two
 * paragraphs is an empty line.
 */
export function copySentences(event: ClipboardEvent<HTMLElement>) {
  const area = event.currentTarget
  const selection = window.getSelection()
  const range = selection?.rangeCount ? selection.getRangeAt(0) : null
  // Without marked text, the clipboard keeps what it has.
  if (!range || range.collapsed || !area.contains(range.commonAncestorContainer)) {
    return
  }

  const chosen = [area, ...area.querySelectorAll<HTMLElement>('[data-sentence]')].filter(
    (element) => element.dataset.sentence !== undefined && range.intersectsNode(element),
  )
  const hasSpace = chosen.slice(1).some(startsParagraph)
  if (!hasSpace && !chosen.some((element) => element.querySelector('[data-start]'))) {
    return
  }

  event.preventDefault()
  event.clipboardData.setData(
    'text/plain',
    chosen.reduce((all, element) => {
      const text = readChosen(element, range)
      return all && text ? `${all}${startsParagraph(element) ? '\n\n' : '\n'}${text}` : all || text
    }, ''),
  )
}

const startsParagraph = (element: HTMLElement) => element.dataset.startsParagraph !== undefined

function readChosen(element: HTMLElement, range: Range): string {
  const squares = [...element.querySelectorAll<HTMLElement>('[data-start]')]
  const chosen = squares.filter((square) => range.intersectsNode(square))
  const first = chosen[0]
  const last = chosen.at(-1)

  if (first && last) {
    return element.dataset.sentence!.slice(
      Number(first.dataset.start),
      Number(last.dataset.start) + (last.textContent?.length ?? 0),
    )
  }
  if (squares.length > 0) {
    return ''
  }

  // A sentence without squares.
  const part = document.createRange()
  part.selectNodeContents(element.querySelector('[lang]') ?? element)
  if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) {
    part.setStart(range.startContainer, range.startOffset)
  }
  if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) {
    part.setEnd(range.endContainer, range.endOffset)
  }
  return part.toString().trim()
}
