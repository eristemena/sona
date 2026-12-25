import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadConfig, readEnvFile } from "../../apps/server/src/config.js";
import { checkPassword, hashPassword, isPasswordHash } from "../../apps/server/src/password.js";
import { runSetup } from "../../apps/server/src/setup.js";

const PASSWORD = "a long test password";
let directory: string;
let envFile: string;

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), "sona-setup-"));
  envFile = path.join(directory, "config", "sona.env");
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

/** Answers the questions in order and remembers all that was shown. */
async function setup(answers: string[]) {
  const shown: string[] = [];
  const secretQuestions: string[] = [];
  await runSetup({
    envFile,
    say: (message) => shown.push(message),
    ask: async (question, options) => {
      shown.push(question);
      if (options?.secret) {
        secretQuestions.push(question);
      }
      const answer = answers.shift();
      if (answer === undefined) {
        throw new Error(`No answer for: ${question}`);
      }
      return answer;
    },
  });
  expect(answers).toEqual([]);
  return { shown: shown.join("\n"), secretQuestions };
}

describe("password", () => {
  it("knows the right one and keeps nothing that can be read back", async () => {
    const first = await hashPassword(PASSWORD, 10);
    const second = await hashPassword(PASSWORD, 10);

    expect(await checkPassword(PASSWORD, first)).toBe(true);
    expect(await checkPassword(`${PASSWORD} `, first)).toBe(false);
    expect(first).not.toBe(second);
    expect(first).not.toContain(PASSWORD);
  });

  it("refuses a damaged one", async () => {
    const good = await hashPassword(PASSWORD, 10);
    for (const bad of ["", PASSWORD, "scrypt:10::", good.slice(0, -5), good.replace("10", "99")]) {
      expect(isPasswordHash(bad)).toBe(false);
      expect(await checkPassword(PASSWORD, bad)).toBe(false);
    }
  });
});

describe("setup", () => {
  it("saves the password and the keys, and shows none of them", async () => {
    const { shown, secretQuestions } = await setup([PASSWORD, PASSWORD, "voice-typed", "sk-ant-typed_1"]);

    const config = loadConfig(envFile);
    expect(await checkPassword(PASSWORD, config.passwordHash)).toBe(true);
    expect(statSync(envFile).mode & 0o777).toBe(0o600);
    expect(config.voiceKey).toBe("voice-typed");
    expect(config.textKey).toBe("sk-ant-typed_1");
    expect(secretQuestions).toHaveLength(4);
    for (const secret of [PASSWORD, "voice-typed", "sk-ant-typed_1", config.passwordHash]) {
      expect(shown).not.toContain(secret);
    }
    expect(readFileSync(envFile, "utf8")).not.toContain(PASSWORD);
  });

  it("works without a key", async () => {
    await setup([PASSWORD, PASSWORD, "", ""]);
    expect(loadConfig(envFile)).toMatchObject({ voiceKey: null, textKey: null });
  });

  it("refuses a short password and two different ones", async () => {
    await setup(["short", PASSWORD, "another password", PASSWORD, PASSWORD, "", ""]);
    expect(await checkPassword(PASSWORD, loadConfig(envFile).passwordHash)).toBe(true);
  });

  it("keeps everything when run again, also other lines of the file", async () => {
    await setup([PASSWORD, PASSWORD, "voice-typed", "sk-ant-typed_1"]);
    writeFileSync(envFile, `${readFileSync(envFile, "utf8")}SONA_PUBLIC_URL="https://sona.example.com"\n`);
    const before = readEnvFile(envFile);

    await setup(["n", "", ""]);
    expect(readEnvFile(envFile)).toEqual(before);

    await setup(["y", "a second password", "a second password", "", "sk-ant-new"]);
    const after = loadConfig(envFile);
    expect(await checkPassword(PASSWORD, after.passwordHash)).toBe(false);
    expect(after.textKey).toBe("sk-ant-new");
    expect(after.voiceKey).toBe("voice-typed");
    expect(after.publicUrl?.host).toBe("sona.example.com");
  });

  it("changes nothing when it stops halfway", async () => {
    await setup([PASSWORD, PASSWORD, "voice-typed", ""]);
    const before = readFileSync(envFile, "utf8");

    await expect(setup(["y", "a second password"])).rejects.toThrow("No answer");
    await expect(setup(["n", 'bad"key', ""])).rejects.toThrow("Nothing was changed");

    expect(readFileSync(envFile, "utf8")).toBe(before);
    expect(readdirSync(path.dirname(envFile))).toEqual(["sona.env"]);
  });
});

describe("start", () => {
  const write = (text: string, mode = 0o600) => {
    writeFileSync(path.join(directory, "sona.env"), text);
    chmodSync(path.join(directory, "sona.env"), mode);
    return path.join(directory, "sona.env");
  };

  it("does not start without a good password", async () => {
    expect(existsSync(envFile)).toBe(false);
    expect(() => loadConfig(envFile)).toThrow("no password yet");
    expect(() => loadConfig(write(""))).toThrow("no password yet");
    expect(() => loadConfig(write(`SONA_PASSWORD_HASH="${PASSWORD}"`))).toThrow("no password yet");
  });

  it("does not start when other users can read the file", async () => {
    const text = `SONA_PASSWORD_HASH="${await hashPassword(PASSWORD, 10)}"`;
    expect(() => loadConfig(write(text, 0o644))).toThrow("Other users can open");
    expect(() => loadConfig(write(text, 0o640))).toThrow("Other users can open");
    expect(loadConfig(write(text)).publicUrl).toBeNull();
  });

  it("accepts only a plain https public address", async () => {
    const hash = `SONA_PASSWORD_HASH="${await hashPassword(PASSWORD, 10)}"\n`;
    for (const url of ["http://sona.example.com", "https://sona.example.com/x", "sona.example.com"]) {
      expect(() => loadConfig(write(`${hash}SONA_PUBLIC_URL="${url}"`))).toThrow("SONA_PUBLIC_URL");
    }
  });

  it("accepts another place for the voice, and only a plain name", async () => {
    const hash = `SONA_PASSWORD_HASH="${await hashPassword(PASSWORD, 10)}"\n`;
    expect(loadConfig(write(hash)).voiceRegion).toBeUndefined();
    expect(loadConfig(write(`${hash}AZURE_SPEECH_REGION="eastus"`)).voiceRegion).toBe("eastus");
    expect(() => loadConfig(write(`${hash}AZURE_SPEECH_REGION="evil.test/x"`))).toThrow("AZURE_SPEECH_REGION");
  });

  it("does not put the keys where other programs can see them", async () => {
    await setup([PASSWORD, PASSWORD, "voice-typed", ""]);
    loadConfig(envFile);
    expect(JSON.stringify(process.env)).not.toContain("voice-typed");
  });
});
