import { normalizeSearchText } from './content-id.js'
import { normalizeArticleText, splitKoreanArticleSentences } from './sentence-splitter.js'

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
  }

// A page can be made to be slow on purpose. These functions go over it once,
// so 5 MB of open tags cannot keep Sona busy.

interface HtmlElement {
  start: number
  end: number
  inner: string
}

function* findElements(html: string, name: string): Generator<HtmlElement> {
  const open = new RegExp(`<${name}\\b`, 'gi')
  const close = new RegExp(`</${name}>`, 'gi')

  for (let match = open.exec(html); match; match = open.exec(html)) {
    const innerStart = html.indexOf('>', match.index) + 1
    close.lastIndex = innerStart
    const closing = innerStart > 0 ? close.exec(html) : null
    if (!closing) {
      return
    }

    yield { start: match.index, end: close.lastIndex, inner: html.slice(innerStart, closing.index) }
    open.lastIndex = close.lastIndex
  }
}

function firstElement(html: string, name: string): string | undefined {
  return findElements(html, name).next().value?.inner
}

function removeElements(html: string, name: string): string {
  const kept: string[] = []
  let position = 0

  for (const { start, end } of findElements(html, name)) {
    kept.push(html.slice(position, start), ' ')
    position = end
  }

  return kept.join('') + html.slice(position)
}

function removeTags(html: string): string {
  // After the last ">" no tag can end, so there is nothing to look for.
  const end = html.lastIndexOf('>') + 1
  return html.slice(0, end).replace(/<[^>]+>/g, ' ') + html.slice(end)
}

const removeCode = (html: string) => ['script', 'style', 'noscript'].reduce(removeElements, html)

function stripHtml(html: string): string {
  return decodeHtmlEntities(
    removeTags(
      html
        .replace(/<br\s*(?:\/\s*)?>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<\/div>/gi, '\n'),
    ),
  )
}

function findMetaTitle(html: string, property: RegExp): string | null {
  for (const tag of html.split(/<meta(?=[^>])/i).slice(1)) {
    const end = tag.indexOf('>')
    const start = tag.slice(0, Math.max(end, 0)).search(property)
    const content = start < 0 ? null : tag.slice(start).match(/content=["']([^"']+)["']/i)

    if (content && start + content.index! < end) {
      return content[1]!.trim()
    }
  }

  return null
}

export function normalizeArticleUrl(url: string): string {
  const normalized = url.trim()
  let parsed: URL

  try {
    parsed = new URL(normalized)
  } catch {
    throw new Error('This is not a web address.')
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('The address must start with http or https.')
  }

  parsed.hash = ''
  return parsed.toString()
}

export interface ArticleSource {
  title: string | null
  text: string
  /** The same text with only the line breaks that the page shows. It says where its paragraphs are. */
  shownText: string
}

export function extractArticleSource(html: string): ArticleSource {
  const candidateHtml =
    firstElement(html, 'article') ?? firstElement(html, 'main') ?? firstElement(html, 'body') ?? html
  const content = removeCode(candidateHtml)
  const text = normalizeArticleText(stripHtml(content))
  // A line break in the file of a page is only a blank.
  const shownText = stripHtml(content.replace(/[\r\n]+/g, ' '))

  const title =
    findMetaTitle(html, /property=["']og:title["']/i)
    ?? findMetaTitle(html, /name=["']twitter:title["']/i)
    ?? firstElement(html, 'title')?.trim()
    ?? null

  return {
    title,
    text,
    shownText,
  }
}

/** The first sentence of a text, or the first line of a song. */
function shortenTitle(first: string): string {
  return first.length > 48 ? `${first.slice(0, 45).trimEnd()}...` : first
}

function deriveTitleFromText(text: string): string {
  return shortenTitle(splitKoreanArticleSentences(text)[0] ?? normalizeArticleText(text)) || 'Imported article'
}

export function deriveSongTitle(providedTitle: string | undefined, firstLine: string): string {
  return providedTitle?.trim() || shortenTitle(firstLine)
}

function deriveTitleFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url)
    const lastPathSegment = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).at(-1) ?? '').replace(/[-_]+/g, ' ').trim()
    return lastPathSegment || parsed.hostname
  } catch {
    return null
  }
}

export function deriveArticleTitle(input: { providedTitle?: string; scrapedTitle?: string | null; url?: string; text: string }): string {
  const providedTitle = input.providedTitle?.trim()
  if (providedTitle) {
    return providedTitle
  }

  const scrapedTitle = input.scrapedTitle?.trim()
  if (scrapedTitle) {
    return scrapedTitle
  }

  return deriveTitleFromUrl(input.url ?? '') ?? deriveTitleFromText(input.text)
}

export function createArticleSearchText(title: string, sentences: string[], sourceDetail?: string): string {
  return normalizeSearchText([title, sourceDetail ?? '', ...sentences].join(' '))
}

export function createArticleDuplicateCheckText(sentences: string[]): string {
  return normalizeSearchText(sentences.join(' '))
}