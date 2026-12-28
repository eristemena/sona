# Feature Specification: The Kind of a Word, and Its Basic Form

**Created**: 2026-12-28 | **Status**: Live since 2026-12-28, also step 2, the old cards

**Input**: the word note does not say what kind of word it is. The owner: "for word ending with 요, Sona doesn't explain the form of the word, is it noun, verb etc", and
later: "Apparently not only those ending with 요. I think it's helpful for us to be able to tell which is noun, verb etc". So it is for every word. A small fix without a
phase number, so there is only this file.

## What the owner will see

One new line under the meaning. The pattern stays below it.

| Word | Today | New line |
|---|---|---|
| 바빠요 | "sibuk?", then "Bentuk sopan -아요" | kata sifat, dari 바쁘다 (sibuk) |
| 먹을까요 | "bagaimana kalau kita makan", then "-(으)ㄹ까요?: ..." | kata kerja, dari 먹다 (makan) |
| 보러 | "untuk nonton", then "-(으)러: tujuan pergi/datang" | kata kerja, dari 보다 (melihat, menonton) |
| 김치를 | the meaning, then the particle | kata benda, dari 김치 |

In English: "adjective, from 바쁘다 (to be busy)".

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | A word that you tapped before has no line yet. When does it come? | **In the open note, after some seconds.** The old answer shows at once, and nothing else in it changes | Only at the next tap |
| B | The 53 cards that you have now? | **One tap in Settings, with the price, as for the Indonesian texts.** Until then they look as today | Without a tap, when a card is shown. Then the line comes while you already choose a rating, and Sona pays without asking |
| C | Can you change the line in "Edit card"? | **No, not in this fix.** First we see how often it is wrong | Two more fields: the kind, and the basic form |
| D | Which kind is 있어요 ("ada")? The dictionary has three: adjective in 책이 있어요 (there is, to have), verb in 집에 있어요 (to stay), helping verb in 보고 있어요 | **Always "verb".** One word, one answer. Sona sets it, so Claude cannot be wrong here. 없어요 is an adjective, the only kind that the dictionary has for it | By the sentence, as in the dictionary. Then the same word says "kata sifat" in one line and "kata kerja" in the next |

## Two steps

With the old cards, this is too large for one small fix. So:

1. **The word note and new cards.** All of this file, except FR-018 to FR-020.
2. **The old cards**: the row in Settings. It gets its own yes, after the owner has used step 1 for some days. A line that is often wrong should not go on 53 cards.

## The problem

- `word-prompts.ts` never asks Claude for the kind or the basic form. The column `part_of_speech` holds the pattern, and `canonicalForm` is only the tapped word.
- The basic form sometimes stands in the text of "Explain grammar". That is a second tap, and a card often does not have it.

**The numbers**, from a copy of the backup of 2026-12-28 (the copy is deleted):

| | Number | What happens |
|---|---|---|
| Cards | 53, all with their sentence | Step 2 |
| Saved word answers of the model of today | 177 | One small question each, only when that word is tapped again |
| Saved word answers of the old model | 275 | Made again at the next tap, as today. The line comes with it, for no extra request |

## Requirements

**The line**

- **FR-001**: The word note MUST show the kind of the word and its basic form, in one line under the meaning, in the language of the meanings.
- **FR-002**: The back of a review card MUST show the same line under the meaning. The front MUST NOT, because it would help too early.
- **FR-003**: Claude MUST choose the kind from this list, or say "unclear". Sona writes the name itself:

| Kind | English | Indonesian |
|---|---|---|
| noun | noun | kata benda |
| name of a person or a group | name | nama |
| pronoun | pronoun | kata ganti |
| number | number | kata bilangan |
| verb | verb | kata kerja |
| adjective | adjective | kata sifat |
| determiner, such as 이 or 새 before a noun | determiner | kata penentu |
| adverb | adverb | kata keterangan |
| particle | particle | partikel |
| exclamation | exclamation | kata seru |

- **FR-004**: The kind is the one of the main word in this sentence, as in the dictionary of the National Institute of Korean Language. An ending does not change it: 크게 is an adjective, from 크다.
- **FR-005**: When the word is already its basic form, only the kind MUST show: "kata keterangan" for 빨리.
- **FR-006**: The meaning of the basic form stands in brackets, at most 4 words. It MUST NOT show when it is the same as the meaning above, or when it is empty.
- **FR-007**: When the kind is not clear, or a check fails, the line MUST NOT show. The rest of the note stays. Sona never guesses, and says nothing about it.

**Special words**

| Word | Line |
|---|---|
| 네, 와 | kata seru |
| 학생이에요, a noun with 이다 | kata benda, dari 학생 (siswa) |
| 커피요, 요 after a noun | kata benda, dari 커피 (kopi) |
| 저는, 제가, 전 | kata ganti, dari 저 (saya) |
| 지민이가 | nama, dari 지민 |
| 서울에서, a place | kata benda, dari 서울 |
| 두 | kata bilangan |
| 두시에, a number and its counter in one word | kata bilangan, dari 두시 (jam dua) |
| 시에, from "3시에" | kata benda, dari 시 (jam) |
| 할 and 거예요, two words that are one form | Each word for itself: kata kerja, dari 하다. And: kata benda, dari 거 |
| 할거예요, the same without a space | kata kerja, dari 하다 (melakukan) |
| 예쁜, before a noun | kata sifat, dari 예쁘다 (cantik) |
| 날, 넌, 네가, short forms that songs use a lot | kata ganti, dari 나 (aku). And: kata ganti, dari 너 (kamu) |
| 영활, short for 영화를 | kata benda, dari 영화 (film) |
| 있어요, also in 보고 있어요 | kata kerja, dari 있다 (ada). See choice D |
| 싶어요, a helping word | The kind that the dictionary gives after "helping": kata sifat, dari 싶다 (ingin) |
| 는, only a particle | partikel |
| "coffee", "coffee를", "ㅋㅋ" | No line. It is only for words of whole Korean syllables |

**The checks, before the line is saved. They are free**

- **FR-008**: The basic form of a verb or an adjective MUST end in 다, and MUST start with the same first consonant as the tapped word. That sound never changes in Korean:
  바빠요 and 바쁘다. It stops an answer such as 먹다 for 드세요.
- **FR-009**: The basic form of every other kind MUST fit the tapped word in one of three ways:
  1. It is the start of the word: 저 in 저는.
  2. The word is the basic form with only ㄴ or ㄹ added under its last syllable: 난, 날, 넌, 널, 전, 절, 뭘, 여긴, 이건 (이거), 영활 (영화). Nothing may come after it, so 무 for 물을 is refused.
  3. It is in a short fixed list, where a vowel or the noun itself changes. For 나: 내, 내가. For 너: 네, 네가, 니가. For 저: 제, 제가. For 누구: 누가. For 거: 게. For 이거, 그거 and 저거: 이게,
     그게, 저게. For 이것, 그것 and 저것: the words that start with 이거, 이건, 이걸, 이게, and the same with 그 and 저. For 것: the words that start with 거, 건, 걸, 게. For 무엇: the words that
     start with 뭐, 뭘, 뭔.
- **FR-010**: The basic form MUST be whole Korean syllables, and the kind MUST be from the list.

**A word that was tapped before** (choice A)

- **FR-011**: The saved answer MUST show at once. When it never got a line, Sona MUST ask Claude only for the line. The saved meaning, pattern and explanation MUST stay letter for letter.
- **FR-012**: The line MUST come into the open note. Its place is free from the start, so the buttons do not move. When no line comes, the place stays empty until the note closes.
- **FR-013**: "Unclear" and a failed check MUST be saved, so the same word is not paid for again and again. The refused answer is saved with it, so a better check later can use it
  without a new request. When Claude cannot be reached or the limit is reached, nothing is saved, and the next
  tap tries again. The note shows no error for it.
- **FR-014**: Two taps, or two devices, MUST make one request.
- **FR-015**: "Explain grammar" MUST NOT change a line that is there.

**New cards**

- **FR-016**: "Add to deck" MUST save the line with the card. When the card was added before the line came, the card MUST get it too. A card without a line also gets it when its word is tapped again in
  its sentence.
- **FR-017**: The kind and the basic form are saved once for a card, so they are the same in both languages. Only the meaning in the brackets has two languages. When it is missing in the language that
  the card shows, there are no brackets.

**Old cards, step 2** (choice B)

- **FR-018**: Settings MUST say how many cards have no line and what it costs. One tap makes all, 10 cards in one request. It goes on when the page is closed. The reasons for a stop are the ones of
  the Indonesian texts.
- **FR-019**: A card without a line MUST look as today, without a sign. "Unclear" counts as done.
- **FR-020**: Only the line may change on a card. Its texts and its review dates MUST stay.
- **FR-024**: One request MUST ask for the meaning in the brackets in both languages, so another choice in Settings needs no second tap.
- **FR-025**: A card whose word the note already knows as "unclear" MUST NOT be offered. When Claude is sure at a later tap, the card gets the line.
- **FR-026**: An answer that is missing, double or for another word is not saved, and the card stays in the offer. A clear answer with a form that cannot be right counts as "unclear".

**Look**

- **FR-021**: The line is normal text in `--ink`, not bold, so it is not the pattern. The basic form is in the Korean font. It may take two lines at 320 px. Nothing is cut, and the basic form is
  never divided.
- **FR-022**: A screen reader MUST read the basic form with a Korean voice (`lang="ko"`), and the rest in the language of the meanings.
- **FR-023**: On a phone the note stays at most 45% of the screen and scrolls inside.

## Decisions

- **The word answer needs no migration.** `response_json` takes three new fields. The version before ignores them.
- **Cards need a new table, migration 019**: the card, the kind, the basic form, its meaning in English and in Indonesian. No old table changes, so the version before opens the data. "Clear" deletes the
  word answers, so a card cannot only borrow from them.
- **The server puts the line on the card, not the page.** So a page that is still open from before works too.
- **The three new fields come last in the answer of Claude**, after the meaning and the pattern. The task text for a word changes in both languages. `prompts-unchanged.test.ts` gets the new text for
  this one task, and all others stay letter for letter.
- **"Verb", "adjective" and "basic form" mean the same as in "Break it down"**, with one difference: there, 이다 after a noun counts as a verb. Here 학생이에요 is a noun, because the owner tapped the
  word 학생.
- **`DESIGN.md` says today**: "Do not change the text while the note is open". It gets one exception, this line.
- **"Unclear" on a card is a row in the same table**, with `unclear` as its kind and no basic form. No new migration: the version before does not know that kind, and shows no line. It keeps no refused answer,
  as the word answers do (FR-013), because a later tap on the word can still give the line.
- **The work after one tap is shared** with the Indonesian texts (`card-work-runner.ts`). Each has its own saved state, so both can run at the same time.
- **The way back is the version before.** Cards that it makes have no line, and get one later as in FR-016.

## Price (estimates)

| | Dollars |
|---|---|
| A new word | About $0.005. The line is about $0.0015 of it (counted on 2026-12-28, the first estimate was less than $0.001) |
| A word that was tapped before | About $0.002, once |
| All 53 old cards, step 2 | About $0.06, once (the paid test: $0.0012 for one card). Settings says about $0.08, so the real price is not higher |

## Known limits

- Claude can choose a wrong kind that passes the checks. The checks see the form, not the grammar.
- A wrong line in a word note goes away only with "Clear", for all words. On a card it stays (choice C).
- A word that is itself a short noun can pass with a wrong basic form: 무 for 물 (water), because it looks like 무 with ㄹ. Claude would have to make that mistake first.
- 안 or 못 written together with its verb, such as 안먹어요, gets no line: the first consonant is another one.
- The word note and "Break it down" are two answers of Claude. They can say different kinds for the same word.

## Not in this fix

Colours for kinds, a list of all nouns or verbs, exercises with them, and the kind in "Break it down".

## Tests, written first, and they must fail

1. **The checks**: good and bad basic forms for each kind, all words of FR-009, 물을 with 무 (refused), and all rows of "Special words".
2. **The line**: each kind in both languages, already the basic form, no brackets, and no line.
3. **The question**: the list of kinds, the new fields at the end, and all other task texts unchanged.
4. **A saved answer**: with a line, nothing is asked. Without one, one small question, and the old text stays letter for letter. "Unclear" is not asked again. A failure is.
5. **The open note**: the line comes in, the buttons stay in their place, and a line that comes after another word was tapped does not show.
6. **Cards**: the line from "Add to deck", also when it comes later, in both languages. A rating and "Edit card" do not lose it.
7. **The data**: the version before opens the data after migration 019, rates a card and adds one.
8. **Old cards**: one tap, groups of 10, a stop with its reason, only the rest at the next tap, "unclear" is not paid again, both languages, and nothing else on a card changes. The row in Settings in each state.

## The paid test

Only after the owner's own yes to its price. Invented sentences and common words only.

- 20 common words and 16 special ones, with 날, 네가, 영활, 책이 있어요 and 보고 있어요, each with the small question, in both languages. 8 of them also with the full question in both languages.
- **About $0.24. It stops before $0.30.** The first estimate was $0.18. The real questions are longer (tokens counted for free on 2026-12-28).
- Each kind and each basic form is compared with the dictionary of the National Institute of Korean Language. Three differences are wanted: "name" is a noun there, 두 is a determiner, and 있다 is not always a verb (choice D). Each wrong one
  is reported.
- *Result on 2026-12-28: 88 of 88 right, for $0.26.* The dictionary site did not answer that day, so the expected kinds were compared with the English Wiktionary.
- Step 2 has its own small test: 20 words in 2 requests, each word with both languages. **About $0.02. It stops before $0.10**, because one answer could be long. It has its own yes.
- *Result of step 2 on 2026-12-28: 19 of 20 right, none wrong, for $0.022.* 있어요 in "보고 있어요" came back without a line. So the question now says that a helping word stands for itself, and the test
  has three more helping words. *The second run, with its own yes: 20 of 20 right, for $0.024.*

## Checks by hand

- Edge at 320, 390, 768, 1200 and 1440 px, light and dark: a short line, a long one, no line, and a line that comes late. In the word note and on the back of a card.
- On low phones, measure if "Add to deck" is still visible without scrolling, before and after. Report it when not.
- All tests, the type check, the builds, and the container test with the way back. `DESIGN.md` gets the line in the same change.
- After the deploy, the owner tests it on the phone and the Mac.

**Done on 2026-12-28**: 1,917 tests, the type check, the builds and 95 container checks pass. In Edge the buttons stay in their place when the line comes late, except at 320 px when it needs two rows.
"Add to deck" is fully visible at 375 x 667 and 390 x 664. At 360 x 640 its lower edge is cut, and at 320 x 568 it needs a scroll. The owner tested it in the live app: it works.

**Step 2, done on 2026-12-28**: 1,951 tests, the type check, the builds and 95 container checks pass. The version before opens the data with "unclear" cards, rates a card and adds one.
In Edge from 320 to 1440 px the row in Settings has no cut text, and from 641 px the offer is 96 px high. The owner tested it in the live app: it works.

## Steps with their own yes

1. **[YES]** This spec, with choices A to D. Then the tests and the code of step 1. *Yes on 2026-12-28, with all advice*
2. **[YES]** The paid test, about $0.24. *Yes on 2026-12-28, done*
3. **[YES]** The commit. The push follows it. *Yes on 2026-12-28*
4. **[YES]** The deploy. *Yes on 2026-12-28*
5. **[YES]** The owner's test and the last docs commit, asked in one question. The push follows it, so nothing stays open. *Yes on 2026-12-28*
6. **[YES]** Step 2, the old cards: the tests and the code. *Yes on 2026-12-28*
7. **[YES]** Its paid test, about $0.02. *Yes on 2026-12-28, done, and a second run too*
8. **[YES]** Its commit. The push follows it. *Yes on 2026-12-28*
9. **[YES]** Its deploy. *Yes on 2026-12-28*
10. **[YES]** The owner's test and the last docs commit. The push follows it. *Yes on 2026-12-28*
