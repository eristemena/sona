import { describe, expect, it } from 'vitest'

import { createTestServer } from '../setup/web-server.js'

describe('the chosen theme', () => {
  it('is still there after a restart of the server', async () => {
    const first = await createTestServer()
    expect((await first.post('settings/setThemePreference', 'light')).json().result).toEqual({ themePreference: 'light' })
    await first.close(true)

    const second = await createTestServer(first.directory)
    expect((await second.post('settings/getThemePreference')).json().result).toBe('light')
    expect((await second.post('shell/getBootstrapState')).json().result.resolvedTheme).toBe('light')
    await second.close()
  })
})
