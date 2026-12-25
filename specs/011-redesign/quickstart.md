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
