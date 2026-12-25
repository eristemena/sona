# Quickstart: check it by hand

All on the Mac, with a restored backup. Never with the live data.

1. `npm run backup:restore -- <newest backup> <new folder>`.
2. Make a test settings file with a test password and the voice key from the Keychain, mode 600, in a
   folder outside the repo. Start Sona with `SONA_DATA_DIR` and `SONA_ENV_FILE` set to these.
3. **New clip**: open a sentence without a clip and play it at 0.75x, 1x and 1.25x. Watch the highlight.
4. **Shared clip**: open the same sentence in another lesson and on a card. No new request.
5. **Failures**: wrong key; no key; no connection; 21 new clips in a minute. Read each message, then play
   a saved clip and rate a card.
6. **Old clips**: run `renew-clips-command.js`, stop it halfway, run it again. Compare the counts.
7. **Way back**: start the version of commit `3e07c98` on the same data and play an old clip.
8. **Text**: with the Claude key in the test settings file: make a lesson, tap a word, ask for a grammar
   explanation. Open a word with an old explanation: it shows at once, and is new the next time. Then no
   key and a wrong key: read the message, open a saved explanation, play a clip and rate a card.
9. **Memory**: look at the process during steps 3 and 6.
