# Feature Specification: Hyphens in the Latin Letters

**Created**: 2026-12-28 | **Status**: Live since 2026-12-28

**Input**: the owner uses the Latin letters of a word to learn how to pronounce it, and cannot see where a syllable ends: "tteoollil" for 떠올릴. With hyphens it is
"tteo-ol-lil". A small fix without a phase number, so there is only this file. It follows [The Sound of One Word](../029-word-sound/spec.md).

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | Where does Sona cut? | **By sound, as the word is spoken**: "il-geo-yo" for 읽어요, "i-sseo-yo" for 있어요. *Chosen on 2026-12-28* | By the written block: "ilg-eo-yo", "iss-eo-yo". You see the block again, but you do not say it like that |
| B | What if the Latin letters do not fit the Korean word? | **The text stays as today**, without new hyphens. *Chosen on 2026-12-28* | Cut as far as it fits. Then a cut can be wrong, and nobody sees it |

## The problem

- Claude writes the Latin letters. Mostly it writes them without a cut. Sometimes it writes a hyphen, but not at each syllable.
- "eo", "ae" and "ng" can be one sound or two. So the Latin letters alone do not show the syllables. The Korean word does.

**Measured** with a copy of the backup of 2026-12-28 (the copy is deleted), and with a first sketch that cuts by sound:

| Saved words with two or more syllables | 323 |
|---|---|
| Get hyphens at each syllable | 300 |
| Stay as today, because the vowels do not fit the Korean word | 23 |
| A letter changed | 0 |

The sketch also cuts 32 common words right, and 469,224 pairs of syllables that a script made from the official rules.

## Requirements

- **FR-001**: The word note and the back of a review card MUST show the Latin letters with a hyphen between all syllables: "tteo-ol-lil".
- **FR-002**: Sona MUST find the syllables with the Korean word on the screen. A consonant that moves to the next syllable in speech MUST stand there: 읽어요 is
  "il-geo-yo". A double letter that is one sound MUST stay together: 아까 is "a-kka".
- **FR-003**: Hyphens and spaces that Claude wrote MUST be taken out first. Then Sona cuts again.
- **FR-004**: Only hyphens and spaces may change. Each letter MUST stay as Claude wrote it, also a capital: "Seoul" is "Seo-ul".
- **FR-005**: When the letters do not fit the Korean word, the text MUST stay exactly as today, with Claude's own hyphens.
- **FR-006**: A word with anything else than whole Korean syllables MUST stay as today: "K-pop을", "coffee를", "ㅋㅋ". A number, a space and a comma are never part of a
  tapped word: of "3시에", the word is 시에.
- **FR-007**: A word of one syllable MUST have no hyphen.
- **FR-008**: Saved words and cards MUST get the hyphens too, without a request to Claude, a migration or a change in the saved data.
- **FR-009**: On a narrow screen, a long word may go on in the next line only after a hyphen. Nothing may be cut off at 320 px.

## Decisions

- **One pure function in `packages/domain`.** It gets the Korean word and the Latin letters, and runs only when Sona shows them. The question to Claude stays the same.
- **A screen reader gets the same text as the eye.** The word itself is read with a Korean voice, and that is the right way to hear it. An English voice reads
  "tteoollil" wrong too, so a second hidden text would not help.
- **A normal hyphen**, so the browser can break the line there and a copied word has a normal sign.
- **The way back is the version before.** Nothing in the saved data is different.

## Known limits

- When Claude wrote a wrong letter that still fits, Sona cuts it and does not see the mistake.
- About 7 of 100 saved words get no new hyphens. "Edit card" has no field for the Latin letters, as today.
- The rules in the test are written by us. They show that the cuts are right for the official spelling, not that Claude always uses it.

## Not in this fix

Other or better Latin letters from Claude, and Latin letters in other places.

## Tests, written first, and they must fail

1. **The cuts**: 32 common words, with the hard ones: 떠올릴, 강아지, 한국, 서울, 읽어요, 있어요, 박카스, 밖에, 신라.
2. **All pairs of syllables**: each end before each start, made from the official rules.
3. **Claude's own signs**: "ilg-eoyo" becomes "il-geo-yo". "Seoul" keeps its capital.
4. **As today**: letters that do not fit (with their own hyphen), "K-pop을", "ㅋㅋ", one syllable, and an empty text.
5. **The two places**: the word note and the back of a card show the hyphens. The saved text does not change.

## Checks by hand

- Edge, on phone and computer width and at 320 px, in both places, with common words: a short one, a long one such as 기다리겠습니다, and one that does not fit.
- All tests, the type check, the builds and the container test. `DESIGN.md` gets the new rule for the word note and the back of a card.
- After the deploy, the owner looks at it on the Mac and on the phone.

**Done on 2026-12-28**: 1,776 tests, the type check, the builds and 95 container checks pass. The new function cuts 600,000 made-up texts exactly as the sketch did.
In Edge at 320, 390, 1200 and 1552 px nothing is cut off. Only 아름다웠습니다만 needs a second line, at 320 px in the word note, and it breaks after a hyphen.
The owner tested it on the phone and the Mac: it works.

## Steps with their own yes

1. **[YES]** This spec, with choices A and B. Then the tests and the code. *Yes on 2026-12-28*
2. **[YES]** The commit. The push follows it. *Yes on 2026-12-28*
3. **[YES]** The deploy. *Yes on 2026-12-28*
