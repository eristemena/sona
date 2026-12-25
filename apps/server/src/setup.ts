import {
  chmodSync,
  chownSync,
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  renameSync,
  rmSync,
  statSync,
  writeSync,
} from "node:fs";
import path from "node:path";

import { readStoredApiKeys } from "@sona/data/sqlite/remove-api-keys";

import { readEnvFile } from "./config.js";
import { hashPassword, isPasswordHash, MIN_PASSWORD_LENGTH } from "./password.js";

export interface SetupOptions {
  envFile: string;
  databasePath: string;
  /** The answer to a `secret` question is never shown. */
  ask: (question: string, options?: { secret: boolean }) => Promise<string>;
  say: (message: string) => void;
}

const KEYS = [
  { name: "OPENROUTER_API_KEY", label: "OpenRouter key", stored: "openRouter" },
  { name: "OPENAI_API_KEY", label: "OpenAI key", stored: "openAi" },
] as const;

/** Sets the password and the API keys. No value is ever printed. */
export async function runSetup({ envFile, databasePath, ask, say }: SetupOptions) {
  const values = readEnvFile(envFile);
  const yes = async (question: string) =>
    /^y(es)?$/i.test((await ask(`${question} (y/N) `)).trim());

  if (
    !isPasswordHash(values.SONA_PASSWORD_HASH ?? "") ||
    (await yes("Sona already has a password. Set a new one? All devices must log in again."))
  ) {
    values.SONA_PASSWORD_HASH = await hashPassword(await askPassword(ask, say));
  }

  const stored = readStoredApiKeys(databasePath);
  for (const { name, label, stored: field } of KEYS) {
    const inData = stored[field];

    if (inData && !values[name]) {
      values[name] = inData;
      say(`${label}: taken from the study data.`);
    } else if (inData && inData !== values[name]) {
      if (await yes(`${label}: the study data has another one. Use that one?`)) {
        values[name] = inData;
      }
    } else if (!inData) {
      const typed = (
        await ask(
          values[name]
            ? `${label}: already set. Type a new one, or press Enter to keep it: `
            : `${label}: type it, or press Enter to skip: `,
          { secret: true },
        )
      ).trim();
      if (typed) {
        values[name] = typed;
      }
    }
  }

  writeEnvFile(envFile, values);
  say(`Saved in ${envFile}`);
  say("Start Sona again to use it: npm run web");
}

async function askPassword(
  ask: SetupOptions["ask"],
  say: SetupOptions["say"],
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const password = await ask(
      `New password, at least ${MIN_PASSWORD_LENGTH} characters: `,
      { secret: true },
    );
    if (password.length < MIN_PASSWORD_LENGTH) {
      say("That is too short.");
    } else if ((await ask("The same password again: ", { secret: true })) !== password) {
      say("The two are not the same.");
    } else {
      return password;
    }
  }

  throw new Error("No password was set. Nothing was changed.");
}

/** Writes a new file and then renames it, so a stop halfway keeps the old one. */
function writeEnvFile(file: string, values: Record<string, string>) {
  const lines = Object.entries(values).map(([name, value]) => {
    if (/["\\\r\n]/.test(value)) {
      throw new Error(`${name} has a character that cannot be saved. Nothing was changed.`);
    }
    return `${name}="${value}"\n`;
  });

  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.new`;
  rmSync(temporary, { force: true });

  try {
    const handle = openSync(temporary, "wx", 0o600);
    try {
      writeSync(handle, lines.join(""));
      fsyncSync(handle);
    } finally {
      closeSync(handle);
    }

    // On a server the file belongs to root and the service reads it by its group.
    if (existsSync(file)) {
      const { uid, gid, mode } = statSync(file);
      if (uid !== process.getuid?.() || gid !== statSync(temporary).gid) {
        chownSync(temporary, uid, gid);
        chmodSync(temporary, mode & 0o640);
      }
    }
    renameSync(temporary, file);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}
