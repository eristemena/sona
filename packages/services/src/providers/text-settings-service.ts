import type {
  ProviderKeyStatus,
  ValidateTextKeyResult,
} from '@sona/domain/contracts/window-sona'

import type { Claude } from './claude.js'
import { ClaudeError } from './claude-error.js'

export class TextSettingsService {
  private lastValidatedAt: number | null = null
  private lastValidationState: ProviderKeyStatus['lastValidationState'] = 'idle'

  constructor(
    private readonly claude: Pick<Claude, 'isConfigured' | 'checkKey'>,
    private readonly model: string,
  ) {}

  getProviderKeyStatus(): ProviderKeyStatus {
    return {
      configured: this.claude.isConfigured(),
      lastValidatedAt: this.lastValidatedAt,
      lastValidationState: this.lastValidationState,
    }
  }

  async validateStoredKey(): Promise<ValidateTextKeyResult> {
    let failure: string | null = null
    try {
      await this.claude.checkKey(this.model)
    } catch (error) {
      if (!(error instanceof ClaudeError)) {
        throw error
      }
      failure = error.message
    }

    const checkedAt = Date.now()
    if (this.claude.isConfigured()) {
      this.lastValidatedAt = checkedAt
      this.lastValidationState = failure ? 'failed' : 'success'
    }
    return { ok: !failure, checkedAt, message: failure ?? 'The key for Claude works.' }
  }
}
