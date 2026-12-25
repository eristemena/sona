import path from "node:path";

/**
 * A stored clip reference is a file name. Old desktop rows hold a full path,
 * which is still accepted.
 */
export function resolveAudioFile(audioDirectory: string, stored: string): string {
  return path.isAbsolute(stored) ? stored : path.join(audioDirectory, stored);
}

/** Swaps the stored reference for an address the UI can play. */
export function toPlayableAudio<T extends { audioFilePath: string | null }>(
  asset: T,
  toUrl: (stored: string) => string,
): Omit<T, "audioFilePath"> & { audioUrl: string | null } {
  const { audioFilePath, ...rest } = asset;
  return { ...rest, audioUrl: audioFilePath ? toUrl(audioFilePath) : null };
}
