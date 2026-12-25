import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

let root: string;
let folder: string;

const messages = () =>
  existsSync(path.join(root, "messages"))
    ? readFileSync(path.join(root, "messages"), "utf8").trim().split("\n")
    : [];

/** `sona-<date>-<time>.tar.gz`, some hours ago. */
function nameOf(hoursAgo: number) {
  const date = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
  const two = (value: number) => String(value).padStart(2, "0");
  const day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join("-");
  return `sona-${day}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}.tar.gz`;
}

function program(name: string, script: string) {
  const file = path.join(root, "bin", name);
  writeFileSync(file, `#!/bin/bash\n${script}\n`);
  chmodSync(file, 0o755);
}

/** A pretend server with one backup. */
function server(name: string, content = "a backup", sum?: string) {
  writeFileSync(path.join(root, "remote"), content);
  const checksum = sum ?? createHash("sha256").update(content).digest("hex");
  program(
    "ssh",
    `case "\${@: -1}" in newest) echo "${name} ${content.length} ${checksum}" ;; get) cat "${root}/remote" ;; esac`,
  );
}

const run = () =>
  spawnSync("/bin/bash", ["scripts/mac-backup.sh"], {
    encoding: "utf8",
    env: {
      ...process.env,
      SONA_BACKUP_CONFIG: path.join(root, "config"),
      PATH: `${path.join(root, "bin")}:${process.env.PATH}`,
    },
  });

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "sona-mac-"));
  folder = path.join(root, "GoogleDrive-test", "My Drive", "Sona");
  mkdirSync(path.join(root, "bin"));
  mkdirSync(path.join(root, "config"));
  writeFileSync(
    path.join(root, "config", "backup.env"),
    `SONA_BACKUP_SERVER="nobody@example.com"\nSONA_BACKUP_FOLDER="${folder}"\n`,
  );
  // The owner clicks OK.
  program("osascript", `echo "\${@: -1}" >> "${root}/messages"; echo false`);
  program("pgrep", "exit 0");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe.skipIf(process.platform !== "darwin")("the backup job on the Mac", { timeout: 30_000 }, () => {
  it("gets a new backup once, and says nothing", () => {
    const name = nameOf(5);
    server(name);

    expect(run()).toMatchObject({ status: 0, stdout: `Saved ${name}\n` });
    expect(run()).toMatchObject({ status: 0, stdout: "" });
    expect(readdirSync(folder)).toEqual([name]);
    expect(readFileSync(path.join(folder, name), "utf8")).toBe("a backup");
    expect(messages()).toEqual([]);
  });

  it("does not keep a file that came over damaged", () => {
    server(nameOf(5), "a backup", "0".repeat(64));
    expect(run().status).toBe(1);
    expect(readdirSync(folder)).toEqual([]);
    expect(messages()).toEqual(["There is no Sona backup on this Mac yet."]);
  });

  it("warns once a day when the newest backup is more than 2 days old", () => {
    server(nameOf(49));
    expect(run().status).toBe(1);
    expect(run().status).toBe(1);
    expect(messages()).toHaveLength(1);
    expect(messages()[0]).toMatch(/more than 2 days old: \d{4}-\d\d-\d\d\./);
  });

  it("warns again when nobody clicked OK", () => {
    server(nameOf(49));
    program("osascript", `echo "\${@: -1}" >> "${root}/messages"; echo true`);
    run();
    run();
    expect(messages()).toHaveLength(2);
  });

  it("warns when the server does not answer for more than 2 days, and not before", () => {
    mkdirSync(folder, { recursive: true });
    program("ssh", "exit 255");
    writeFileSync(path.join(folder, nameOf(40)), "x");
    expect(run().status).toBe(0);
    expect(messages()).toEqual([]);

    rmSync(path.join(folder, readdirSync(folder)[0]!));
    writeFileSync(path.join(folder, nameOf(60)), "x");
    expect(run().status).toBe(1);
    expect(messages()).toHaveLength(1);
  });

  it("warns when Google Drive is not running", () => {
    server(nameOf(1));
    program("pgrep", "exit 1");
    expect(run().status).toBe(1);
    expect(messages()[0]).toMatch(/Google Drive is not running/);
  });

  it("keeps the newest 14, and leaves other files alone", () => {
    mkdirSync(folder, { recursive: true });
    for (let day = 1; day <= 15; day += 1) {
      writeFileSync(path.join(folder, nameOf(day * 24)), "x");
    }
    writeFileSync(path.join(folder, "note.txt"), "x");
    server(nameOf(1));
    run();

    const files = readdirSync(folder);
    expect(files.filter((name) => name.startsWith("sona-"))).toHaveLength(14);
    expect(files).toContain("note.txt");
  });
});
