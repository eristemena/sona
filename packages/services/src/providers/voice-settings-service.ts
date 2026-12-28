import { readFile } from 'node:fs/promises'
import path from 'node:path'

import type {
  PreviewVoiceResult,
  ProviderKeyStatus,
  ValidateVoiceKeyResult,
} from '@sona/domain/contracts/window-sona'
import { STUDY_PREFERENCES_SAMPLE_TEXT, type SpeechSpeed } from '@sona/domain/settings/study-preferences'
import type { TtsProviderAdapter } from '@sona/integrations/tts/provider-adapter'

import type { SpeechClipService } from '../content/speech-clip-service.js'
import { SPEECH_VOICE_NAME } from './azure-speech.js'
import { SpeechError } from './speech-error.js'

interface VoiceSettingsServiceOptions {
  provider: TtsProviderAdapter
  clips: SpeechClipService
  getSpeed: () => SpeechSpeed
}

export class VoiceSettingsService {
  readonly voiceName = SPEECH_VOICE_NAME
  private lastValidatedAt: number | null = null
  private lastValidationState: ProviderKeyStatus['lastValidationState'] = 'idle'

  constructor(private readonly options: VoiceSettingsServiceOptions) {}

  getProviderKeyStatus(): ProviderKeyStatus {
    return {
      configured: this.options.provider.isConfigured(),
      lastValidatedAt: this.lastValidatedAt,
      lastValidationState: this.lastValidationState,
    }
  }

  async validateStoredKey(): Promise<ValidateVoiceKeyResult> {
    let failure: string | null = null
    try {
      await this.options.provider.checkKey()
    } catch (error) {
      failure = messageOf(error)
    }

    const checkedAt = Date.now()
    if (this.options.provider.isConfigured()) {
      this.lastValidatedAt = checkedAt
      this.lastValidationState = failure ? 'failed' : 'success'
    }
    return { ok: !failure, checkedAt, message: failure ?? 'The voice service is ready.' }
  }

  /** The sample is saved like every other clip, so only the first time needs the service. */
  async previewVoice(): Promise<PreviewVoiceResult> {
    try {
      const clip = await this.options.clips.ensureNew(STUDY_PREFERENCES_SAMPLE_TEXT, this.options.getSpeed())
      const audio = await readFile(path.join(this.options.clips.audioDirectory, clip.audioFile))
      return {
        ok: true,
        message: `Previewing ${this.voiceName}.`,
        audioDataUrl: `data:audio/mpeg;base64,${audio.toString('base64')}`,
      }
    } catch (error) {
      return { ok: false, message: messageOf(error), audioDataUrl: null }
    }
  }
}

/** Only known reasons. Other errors, like Sona's own limit, go on to the server. */
function messageOf(error: unknown): string {
  if (error instanceof SpeechError) {
    return error.message
  }
  throw error
}
