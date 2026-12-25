import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";

import { isPasswordHash } from "./password.js";

/** A reason not to start, in plain words. */
export class ConfigError extends Error {}

export interface ServerConfig {
  passwordHash: string;
  textKey: string | null;
  voiceKey: string | null;
  /** Where the voice service runs. Only set when it is another place than usual. */
  voiceRegion: string | undefined;
  /** For example `https://sona.example.com`. Only set when Sona is on the Internet. */
  publicUrl: URL | null;
}

export const envFilePath = () =>
  process.env.SONA_ENV_FILE ?? path.join(homedir(), ".config", "sona", "sona.env");

export const dataDirectoryPath = () =>
  process.env.SONA_DATA_DIR ??
  path.join(homedir(), "Library", "Application Support", "sona-web");

/** The values are not put in `process.env`, so other programs do not get them. */
export function readEnvFile(file: string): Record<string, string> {
  return existsSync(file)
    ? (parseEnv(readFileSync(file, "utf8")) as Record<string, string>)
    : {};
}

function checkFileMode(file: string) {
  const { mode, uid } = statSync(file);
  const ownFile = uid === process.getuid?.();
  // A service may read a file that belongs to root through its group.
  const tooOpen = mode & (ownFile ? 0o077 : 0o027);

  if (tooOpen) {
    throw new ConfigError(
      `Other users can open ${file}. Run: chmod ${ownFile ? "600" : "640"} "${file}"`,
    );
  }
}

function parsePublicUrl(value: string | undefined): URL | null {
  if (!value) {
    return null;
  }

  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.href !== `${url.origin}/`) {
    throw new ConfigError(
      "SONA_PUBLIC_URL must be a plain https address, like https://sona.example.com",
    );
  }
  return url;
}

function parseRegion(value: string | undefined): string | undefined {
  if (value && !/^[a-z0-9]+$/.test(value)) {
    throw new ConfigError("AZURE_SPEECH_REGION must be a name like southeastasia");
  }
  return value || undefined;
}

export function loadConfig(file: string): ServerConfig {
  if (!existsSync(file)) {
    throw new ConfigError("Sona has no password yet. Run: npm run web:setup");
  }

  checkFileMode(file);
  const values = readEnvFile(file);

  if (!values.SONA_PASSWORD_HASH || !isPasswordHash(values.SONA_PASSWORD_HASH)) {
    throw new ConfigError(
      "Sona has no password yet, or it is damaged. Run: npm run web:setup",
    );
  }

  return {
    passwordHash: values.SONA_PASSWORD_HASH,
    textKey: values.ANTHROPIC_API_KEY?.trim() || null,
    voiceKey: values.AZURE_SPEECH_KEY?.trim() || null,
    voiceRegion: parseRegion(values.AZURE_SPEECH_REGION?.trim()),
    publicUrl: parsePublicUrl(values.SONA_PUBLIC_URL),
  };
}
