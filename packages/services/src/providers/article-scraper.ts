import { extractArticleSource, normalizeArticleUrl } from '@sona/domain/content'

import { createPublicFetch, PublicFetchError, type PublicFetch } from './public-fetch.js'

interface ArticleScraperRuntime {
  fetch: PublicFetch
}

export interface ScrapedArticle {
  url: string
  title: string | null
  text: string
}

export class ArticleScraper {
  constructor(private readonly runtime: ArticleScraperRuntime = { fetch: createPublicFetch() }) {}

  async scrape(url: string): Promise<ScrapedArticle> {
    const normalizedUrl = normalizeArticleUrl(url)

    let response: Response
    try {
      response = await this.runtime.fetch(normalizedUrl, {
        headers: {
          Accept: 'text/html,application/xhtml+xml',
        },
      })
    } catch (error) {
      if (error instanceof PublicFetchError) {
        throw new Error(`${error.message} You can paste the text instead.`)
      }
      throw new Error('The article could not be retrieved. Paste the text instead or try again when the source is reachable.')
    }

    if (!response.ok) {
      throw new Error('The article could not be retrieved. Paste the text instead or try again when the source is reachable.')
    }

    const html = await response.text()
    const extracted = extractArticleSource(html)

    if (!extracted.text) {
      throw new Error('The article could not be extracted from the provided URL.')
    }

    return {
      url: normalizedUrl,
      title: extracted.title,
      text: extracted.text,
    }
  }
}