# Implementation Plan: Lesson from My Cards

**Branch**: none (`main`) | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)

## Summary

One new service in the server chooses the words, asks Claude for the sentences, checks the answer and saves the lesson. It works on
after its call has answered, and keeps its state in the database. Two new tables remember which word in the text belongs to which card.
Reading, the word note and "Add to deck" look there first. All other lessons work as before.

## Technical Context

**Language/Version**: TypeScript 5 and Node 26 LTS
**New dependencies**: none
**Storage**: SQLite, two new tables in `014_content_library_v3.sql`, one new row in `settings`
**Testing**: Vitest with a pretend Claude; the container test; Edge with invented lessons; one paid test, after the owner's yes
**Constraints**: 2 to 4 requests and 120 seconds for a lesson; the version before must open the data; the repo is public
**Scale/Scope**: one owner, up to 6 words and about 10 sentences for a lesson

## Constitution Check (v2.0.0)

- **Learner-owned server**: pass. Claude gets up to 6 card words with their meanings, and up to 200 single words. No sentences and no
  titles.
- **Learner-owned content**: pass. The lesson is a normal "Generated" lesson. The learner can read, edit and delete it. Its source names
  the card words. The old tables do not change.
- **Bounded review load**: pass. No new cards, and no date, rating or state changes. It makes fewer double cards.
- **Reading and listening**: pass. The voice works as in every lesson. Without Claude nothing is saved, and the page says why.
- **Complexity**: no new program and no new package. The work goes on in the same server after the answer. Without it a phone that locks
  would lose the reason of a failure.
- **Regression coverage and a manual path**: tests for each requirement. Round, lesson, failure, note, edit and delete by hand in Edge.

## Project Structure

```text
packages/domain/src/
  content/card-lesson.ts            NEW  types, how many words are enough, which words come first
  content/card-lesson-prompts.ts    NEW  what Claude is asked
  content/reading-session.ts        marks of a sentence, card words of a lesson
  content/known-word.ts             the status names the word of the card
  contracts/                        the four new calls, for the browser and the desktop app
packages/data/src/sqlite/
  migrations/014_content_library_v3.sql   NEW  lesson_card_words, lesson_card_marks
  card-lesson-repository.ts         NEW  candidates, words for Claude, saves the lesson with its marks
  content-library-repository.ts     marks in the reading session, the card of a mark
  settings-repository.ts            the state of the lesson
packages/services/src/
  content/card-lesson-service.ts    NEW  choose, make, check, save, state
  content/review-card-service.ts, known-word-service.ts   look at the marks first
  content/generated-content-service.ts    its draft is shared
  providers/claude-text.ts          two new questions
apps/server/src/                    four routes, one address
apps/desktop/                       the same four calls
apps/renderer/
  components/library/card-lesson-form.tsx, card-lesson-notice.tsx   NEW
  components/ui/pen-line.tsx        NEW
  components/library, reading, review     the button, the line, the note
  lib/use-card-lesson.ts            NEW  the state, with its questions to the server
scripts/try-card-lesson.ts          NEW  the paid test, with invented words
```

**Structure Decision**: no new package. The service stands next to the other lesson services.

## Not touched

`daily-review-service.ts`. The fault with the rating Good is there, and it gets its own change.

## Way Back

The version before ignores the two tables and the new row. It was tried in memory (see "Data" in the spec), and step T019 tries it again
on a copy of a backup.
