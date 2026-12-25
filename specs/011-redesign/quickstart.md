# Quickstart: check it by hand

All on the Mac, with a restored backup. Never with the live data.

1. `npm run backup:restore -- <newest backup> <new folder>`. Count all rows.
2. Make a settings file with a test password and no keys, mode 600, outside the repo. Start Sona with
   `SONA_DATA_DIR` and `SONA_ENV_FILE` set to these.

## Part 1

3. **Failed rating**: open an answer, stop the server, choose Good. Read the error, start the server, choose Good
   again. One rating is saved.
4. **Rated in another tab**: open the same card in two tabs, rate it in both.
5. **Login ended**: change a sentence in Edit lesson, log out in a second tab, press Save. The same in Add a lesson
   and Edit card. Then without new text.
6. **Keys**: a review with only the keyboard, also right after a click on Review in the menu.
7. **Study day**: rate one card and stop. Home shows it.
8. **Settings**: the field is gone, and the others still save.
9. **Way back**: start the version before on the same data, rate a card on another day, and compare `study_days`.
10. Count all rows again.

## Part 2

Start as above: restored backup, no keys, count all rows.

11. **Each page in both themes at 375, 768, 1280 and 1440 px**: login, Home, Library, Library with the side panel,
    Add a lesson, Reading, Reading with a word, Edit lesson, Review front, answer and card form, Settings, one
    question. Nothing is cut off, `scrollWidth` is not larger than the window.
12. Also 640, 641, 1199 and 1200 px, and page zoom of 200%.
13. **States**: empty search, stopped server on each page with "Try again", a refused delete, an ended login.
14. **Theme**: each of the three choices. With "Same as computer", change the computer. Reload: no flash of the other
    theme.
15. **Keyboard**: every action without the mouse. The focus line is visible everywhere. "Go to the content" is first.
16. **Fonts**: turn the fonts off, the text still shows. Note the size of the fonts for each page.
17. **Login page**: it loads only `/login` files and the icons. Wrong password, wait, slow answer, no JavaScript.
18. **Parts of today**: import a text, read it, look up a saved word, add a card, rate it, edit and delete the lesson.
19. Count all rows again. Start the version before on the same data.
20. One picture of each page for the owner. The pictures do not go into the repo.

## Part 3

Start as above. The backup has due cards and more than 20 active cards.

21. **Today**: the first card, its sentence, the number of cards of the round, the lesson with its sentence, the
    calendar. Compare the study days with the table.
22. **Two keys**: reload, space, 3. One rating is saved, and the next card shows (SC-001).
23. **A round**: do one with all four ratings. The squares, the strip, the end, the number in the menu.
24. **I know this word and Undo**: the word is the next card, and the number is right again.
25. **5 more words**, Stop for now, Done for today, and Read from sentence: the lesson opens at that sentence.
26. **Setting**: 1, 5 and 50. Today and Review follow it.
27. **Nothing due, no lessons, no known words**: with a copy of the data that is changed for it, and with an empty one.
28. **Widths**: 375, 768, 1280 and 1440 px in both themes, 640, 641, 1199, 1200, page zoom 200%, a window of 550 px
    height. No sideways scrolling, nothing is covered.
29. **Stopped server** on Today, on the front, on an answer and at the end. Then start it again.
30. Copy a sentence from the squares. Count all rows. Start the version before on the same data.

## Part 4

Start as above. No keys: Sona has no way to make a paid request. New audio comes from a pretend voice on this computer
that waits as long as the test says.

31. **Before**: run the new version on the backup. One lesson with its place at the last sentence is finished. No other
    row changed.
32. **Read to the end**: a lesson of 30 sentences plays to its end without a click. Look up three words while it plays.
    Turn squares off and on. The bar says "finished", Play starts at sentence 1.
33. **Finished stays**: open the lesson again, look at a word, go back. Today does not offer it. Play sentence 2: it is not
    finished any more. All lessons finished: "Read again".
34. **Waiting**: a clip that takes 0.3, 3 and 8 seconds. Nothing is yellow, "Loading..." after half a second, the text after
    five seconds. Pause while it waits. Ten fast clicks on Next: count the requests.
35. **The limit and no key**: the audio stops with the reason. Saved audio still plays.
36. **The word note**: each state, a long meaning, a long grammar, no answer, a stopped server. Phone: the note is at most
    45% high and the current sentence is above it.
37. **Both looks**: the spoken word is yellow in time, the tapped one has its circle, a long word breaks, a sign outside
    opens its word, copy gives normal text.
38. **Keep playing off**: it stops at the end of a sentence.
39. **Reload while it plays**: the same place, Play, nothing yellow.
40. **Edit lesson**: change, add and delete sentences, a refused save, an ended login, a review card. Delete the sentence
    with the place: the lesson opens at the next one. A lesson from the web shows its address.
41. **Three gaps of part 3**: Today on a phone, Edit card below 1200 px and on a phone.
42. **Widths** as in step 28, and only with the keyboard. Settings: the two new rows.
43. Count all rows. Start the version before on the same data: it opens the lessons and saves a place. Then the new one
    again.

## Part 5

Start as above. No keys: Sona has no way to make a paid request. Generated sentences come from a pretend answer.

44. **Every place**: compare each row of the Library with the open lesson: sentence, "finished", "30 sentences". Compare
    the order with the table.
45. **One click** opens a lesson. Go back without playing: the row and the order stay. Choose another sentence and go
    back: the row shows it and stands first.
46. **Finished and new**: all squares red, all squares empty. A lesson above 80 sentences has one bar.
47. **The same name twice**: both have their date, also while searching.
48. **Tabs, search, sort**: every sort. Nothing found, an empty tab, no lessons, a stopped server.
49. **Three dots**: Edit goes back to the Library. Delete asks, and is refused for a lesson with cards. Only the keyboard.
50. **Add a lesson**: each of the four ways. The slider with mouse and keys. The same text again. A wrong address. An
    empty, a too large and a dropped file. Leave with new text. An ended login. A stopped server.
51. **Settings**: each row saves at once and is there after a reload. A stopped server: the row says so.
52. **Widths** as in step 28, and page zoom 200%. One picture of each page in both themes (SC-003, SC-006).
53. Count all rows. Start the version before on the same data, then the new one again.
