export interface RowPart<Part> {
  part: Part
  /** In squares. */
  length: number
  /** Directly after the part before it, as a particle. */
  isAttached: boolean
}

/** A part and its first square. */
export type PlacedPart<Part> = RowPart<Part> & { at: number }

/** The parts in rows of squares. A word and its particles stay in one row when they fit there. `first` squares stay free at the start. */
export function breakRows<Part>(parts: RowPart<Part>[], columns: number, first = 0): PlacedPart<Part>[][] {
  const rows: PlacedPart<Part>[][] = [[]]
  let used = first
  parts.forEach((part, index) => {
    const after = parts.slice(index + 1)
    const end = after.findIndex(({ isAttached }) => !isAttached)
    const together = [part, ...after.slice(0, end === -1 ? after.length : end)].reduce((sum, { length }) => sum + length, 0)
    const needed = !part.isAttached && together <= columns ? together : part.length
    const space = part.isAttached || rows.at(-1)!.length === 0 ? 0 : 1
    if (used > 0 && used + space + needed > columns) {
      rows.push([])
      used = 0
    } else {
      used += space
    }
    rows.at(-1)!.push({ ...part, at: used })
    used += part.length
  })
  return rows
}

/** A form of the verb stays together. Only one that is longer than a row is cut, at its last space. */
export function cutForm(form: string, columns: number): string[] {
  const space = form.lastIndexOf(' ')
  return Array.from(form).length <= columns || space === -1
    ? [form]
    : [...cutForm(form.slice(0, space), columns), form.slice(space + 1)]
}

/** Gowun Batang 700, as parts of the letter size. They are fixed, so nothing jumps when the font comes. */
const LETTER = 0.92
const SPACE = 0.3
const GAP = 8
const BORDERS = 3
const LARGE = { size: 21, padding: 10 }
const SMALL = { size: 17, padding: 6 }

/** On a phone: three forms that do not fit in one row all get smaller. After that they can need two rows. */
export function fitForms(forms: string[], width: number): { isSmall: boolean; rows: number } {
  const rowsWith = ({ padding, size }: typeof LARGE) => {
    let rows = 1
    let used = -GAP
    for (const form of forms) {
      const letters = Array.from(form)
      const spaces = letters.filter((letter) => letter === ' ').length
      const length = ((letters.length - spaces) * LETTER + spaces * SPACE) * size + 2 * padding + BORDERS
      if (used + GAP + length > width) {
        rows += 1
        used = length
      } else {
        used += GAP + length
      }
    }
    return rows
  }
  return width === 0 || rowsWith(LARGE) === 1 ? { isSmall: false, rows: 1 } : { isSmall: true, rows: rowsWith(SMALL) }
}
