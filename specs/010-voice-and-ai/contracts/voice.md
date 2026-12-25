# Contract: Voice

## What the screens use

| Old | New |
|---|---|
| `settings.getOpenAiApiKeyStatus` | removed: reading and review ask for the clip, and get it or the reason |
| `settings.validateOpenAiKey` | `settings.validateVoiceKey` → `{ ok, checkedAt, message }` |
| `settings.previewTtsVoice({ voice })` | `settings.previewVoice()` → `{ ok, message, audioDataUrl }` |
| `getStudyPreferences`: `openAiKeyStatus`, `availableVoices`, `selectedVoice` | `voiceKeyStatus`, `voiceName` |
| `saveStudyPreferences`: `selectedVoice` | removed |
| `get/setReadingAudioMode`, `get/setReadingAudioVoice` | removed |
| `reading.ensureBlockAudio`, `review.ensureSentenceAudio` | the same |

## Messages when there is no new audio

| Reason | Message |
|---|---|
| no key | `The voice service has no key yet. You can still read the text.` |
| key refused | `The voice service refused the key.` |
| too many in a minute | `Too many new clips in one minute. Try again in <n> seconds.` |
| free amount used up | `The voice service has no free amount left. New audio has to wait, saved audio still plays.` |
| not reachable, or no answer in time | `The voice service does not answer. Try again later.` |
| another problem | `The voice service could not make this audio. Try again later.` |
| Sona's own limit | the message of Phase 8, not changed |

## Commands

| Command | What it does |
|---|---|
| `npm run server:voice-key` | sends the voice key from the Mac's Keychain to `sona-admin add-keys`. Never shows it |
| `sona-admin add-keys` | also takes `AZURE_SPEECH_KEY` |
| `sona-admin renew-clips` | backup, a kept copy, then the old sentences in the new voice. Can stop and start again |
| `node apps/server/dist/renew-clips-command.js` | the same work without the backup, for a test on the Mac |

`renew-clips` prints: how many are done, how many were there already, which numbers failed and why, and
how many have words without a time. It never prints a sentence or a key.
