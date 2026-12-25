import { describe, expect, it, vi } from 'vitest'

import { OpenRouterSettingsService } from '../../packages/services/src/providers/openrouter-settings-service.js'

describe('OpenRouter settings validation', () => {
  it('asks about the key itself and tracks the last validation state', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }))
    const service = new OpenRouterSettingsService({
      fetch: fetchMock,
      getApiKey: () => 'sk-or-test',
    })

    const result = await service.validateStoredKey()

    expect(result.ok).toBe(true)
    expect(result.message).toBe('OpenRouter key is valid.')
    expect(fetchMock).toHaveBeenCalledWith('https://openrouter.ai/api/v1/key', {
      headers: {
        Authorization: 'Bearer sk-or-test',
      },
      method: 'GET',
    })
    expect(service.getProviderKeyStatus()).toEqual({
      configured: true,
      lastValidatedAt: result.checkedAt,
      lastValidationState: 'success',
    })
  })

  it('refuses a key that OpenRouter does not know, in its own words', async () => {
    const service = new OpenRouterSettingsService({
      fetch: vi.fn(async () => new Response('{"error":{"message":"Bad key sk-or-fa...key"}}', { status: 401 })),
      getApiKey: () => 'sk-or-false-key',
    })

    expect(await service.validateStoredKey()).toMatchObject({
      ok: false,
      message: 'OpenRouter refused the API key.',
    })
    expect(service.getProviderKeyStatus().lastValidationState).toBe('failed')
  })

  it('fails closed when no key is configured', async () => {
    const fetchMock = vi.fn()
    const service = new OpenRouterSettingsService({
      fetch: fetchMock,
      getApiKey: () => null,
    })

    const result = await service.validateStoredKey()

    expect(result).toEqual({
      ok: false,
      checkedAt: expect.any(Number),
      message: 'Add an OpenRouter API key before testing the connection.',
    })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(service.getProviderKeyStatus()).toEqual({
      configured: false,
      lastValidatedAt: null,
      lastValidationState: 'idle',
    })
  })
})