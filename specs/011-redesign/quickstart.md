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
