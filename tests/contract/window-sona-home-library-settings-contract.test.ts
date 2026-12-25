import { beforeEach, describe, expect, it, vi } from 'vitest'

import { electronMockState, resetElectronMock } from '../setup/electron-mock.js'

describe('window.sona home, library, and settings contract', () => {
  beforeEach(() => {
    vi.resetModules()
    resetElectronMock()
  })

  it('exposes dashboard and study-preferences methods through the preload bridge', async () => {
    const { createWindowSonaApi } = await import('../../apps/desktop/src/preload/index.js')
    const api = createWindowSonaApi(electronMockState.ipcRenderer)

    type HomeLibrarySettingsApi = {
      shell: {
        getHomeDashboard: () => Promise<unknown>;
      };
      settings: {
        getStudyPreferences: () => Promise<unknown>;
        saveStudyPreferences: (input: {
          roundSize: number;
          koreanLevel: string;
          annotationCacheDays: number;
        }) => Promise<unknown>;
        validateVoiceKey: () => Promise<unknown>;
        validateTextKey: () => Promise<unknown>;
        previewVoice: () => Promise<unknown>;
        clearAnnotationCache: () => Promise<unknown>;
      };
    };

    const typedApi = api as HomeLibrarySettingsApi

    await typedApi.shell.getHomeDashboard()
    await typedApi.settings.getStudyPreferences()
    await typedApi.settings.saveStudyPreferences({
      roundSize: 20,
      koreanLevel: "topik-i-core",
      annotationCacheDays: 14,
    });
    await typedApi.settings.validateVoiceKey();
    await typedApi.settings.validateTextKey()
    await typedApi.settings.previewVoice();
    await typedApi.settings.clearAnnotationCache();
    await api.settings.saveReadingPreferences({ squares: false });

    expect(electronMockState.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      1,
      'sona:shell:get-home-dashboard',
    )
    expect(electronMockState.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      2,
      'sona:settings:get-study-preferences',
    )
    expect(electronMockState.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      3,
      "sona:settings:save-study-preferences",
      {
        roundSize: 20,
        koreanLevel: "topik-i-core",
        annotationCacheDays: 14,
      },
    );
    expect(electronMockState.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      4,
      "sona:settings:validate-voice-key",
    );
    expect(electronMockState.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      5,
      "sona:settings:validate-text-key",
    );
    expect(electronMockState.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      6,
      "sona:settings:preview-voice",
    );
    expect(electronMockState.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      7,
      "sona:settings:clear-annotation-cache",
    );
    expect(electronMockState.ipcRenderer.invoke).toHaveBeenNthCalledWith(
      8,
      "sona:settings:save-reading-preferences",
      { squares: false },
    );
  })

  it('rejects invalid study-preferences payloads before invoking IPC', async () => {
    const { createWindowSonaApi } = await import('../../apps/desktop/src/preload/index.js')
    const api = createWindowSonaApi(electronMockState.ipcRenderer)

    await expect(
      api.settings.saveStudyPreferences({
        roundSize: 0,
        koreanLevel: "topik-i-core",
        annotationCacheDays: 14,
      }),
    ).rejects.toThrow("Invalid study preferences payload.");

    await expect(
      api.settings.saveStudyPreferences({
        roundSize: 20,
        koreanLevel: "",
        annotationCacheDays: 14,
      }),
    ).rejects.toThrow("Invalid study preferences payload.");

    await expect(
      api.settings.saveStudyPreferences({
        roundSize: 20,
        koreanLevel: "topik-i-core",
        annotationCacheDays: 0,
      }),
    ).rejects.toThrow("Invalid study preferences payload.");

    expect(electronMockState.ipcRenderer.invoke).not.toHaveBeenCalled()
  })
})