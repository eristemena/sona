import { describe, expect, it } from 'vitest'

import { splitKoreanArticleSentences } from '../../packages/domain/src/content/sentence-splitter.js'

describe('article paste line breaks', () => {
  it('preserves short lyric-style line breaks as separate content blocks instead of collapsing them into one paragraph', () => {
    expect(splitKoreanArticleSentences([
      'A small boat on the river',
      '오늘도 천천히 걸어가요 (걸어가요)',
      'In my bag, in my pocket',
      'So we walk home in the rain',
    ].join('\n'))).toEqual([
      'A small boat on the river',
      '오늘도 천천히 걸어가요 (걸어가요)',
      'In my bag, in my pocket',
      'So we walk home in the rain',
    ])
  })
})