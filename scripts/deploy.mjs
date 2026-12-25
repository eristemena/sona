// Builds Sona on this computer and puts it on the server. The server gets a
// complete version, so it never runs npm.
//
//   npm run deploy                        test, build, send, try, use
//   npm run deploy -- --back              the previous version comes back
//   npm run deploy -- --setup             first time only: make everything ready
//   npm run deploy -- --data <folder>     send prepared study data. See move:prepare
//                     [--replace]         put the data on the server aside
//   npm run deploy -- --pack <folder>     only make the file for the server
//   npm run server:password               asks for the password, hidden
//   npm run server:voice-key              the voice key goes from the Keychain to the server
//   npm run server:claude-key             the same for the Claude key
//
// ~/.config/sona/deploy.env has the real names:
//   SONA_SERVER="user@server.example.com"      a name for ssh, with sudo there
//   SONA_PUBLIC_NAME="sona.example.com"
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const lock = JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8"));
const NODE_ABI = "147";
/** The ready-made file of better-sqlite3 for each processor. A new version needs new values. */
const SQLITE = {
  version: "12.11.1",
  sha256: {
    x64: "a90711eae785b646d6799b31cf8dd79a5d750b1af72d310472c3b996c5cee92d",
    arm64: "e277fc5bae5847d54351b12f907e9b6929c8f2c5c0660520ae4632b4806ee6f8",
  },
};

const { values } = parseArgs({
  options: {
    back: { type: "boolean" },
    setup: { type: "boolean" },
    password: { type: "boolean" },
    "voice-key": { type: "boolean" },
    "claude-key": { type: "boolean" },
    data: { type: "string" },
    replace: { type: "boolean" },
    pack: { type: "string" },
    // Only for a test in a container.
    arch: { type: "string", default: "x64" },
    label: { type: "string" },
  },
});

function run(program, args, options = {}) {
  const { status, error } = spawnSync(program, args, { cwd: root, stdio: "inherit", ...options });
  if (error || status !== 0) {
    throw new Error(`This did not work: ${options.name ?? `${program} ${args.join(" ")}`}`);
  }
}

const read = (program, args) => execFileSync(program, args, { cwd: root, encoding: "utf8" }).trim();
const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

function serverNames() {
  const file = path.join(homedir(), ".config", "sona", "deploy.env");
  const { SONA_SERVER: server, SONA_PUBLIC_NAME: name } = existsSync(file)
    ? parseEnv(readFileSync(file, "utf8"))
    : {};
  if (!server || !name || server.startsWith("-") || !/^[a-z0-9.-]+$/.test(name)) {
    throw new Error(`Write SONA_SERVER and SONA_PUBLIC_NAME in ${file} first.`);
  }
  return { server, name };
}

async function sqliteFile(arch, to) {
  if (lock.packages["node_modules/better-sqlite3"].version !== SQLITE.version) {
    throw new Error("better-sqlite3 has a new version. Change it in scripts/deploy.mjs too.");
  }
  const name = `better-sqlite3-v${SQLITE.version}-node-v${NODE_ABI}-linux-${arch}.tar.gz`;
  const cache = path.join(homedir(), "Library", "Caches", "sona-deploy");
  const file = path.join(cache, name);

  if (!existsSync(file)) {
    const response = await fetch(
      `https://github.com/WiseLibs/better-sqlite3/releases/download/v${SQLITE.version}/${name}`,
    );
    if (!response.ok) {
      throw new Error(`Cannot get ${name}: ${response.status}`);
    }
    mkdirSync(cache, { recursive: true });
    writeFileSync(`${file}.part`, Buffer.from(await response.arrayBuffer()));
    renameSync(`${file}.part`, file);
  }
  if (sha256(file) !== SQLITE.sha256[arch]) {
    throw new Error(`${file} is not the file that was checked before.`);
  }
  run("tar", ["-xzf", file, "-C", to, "build/Release/better_sqlite3.node"]);
}

/** Only what the server needs: no source, tests, data, desktop app or tools. */
async function pack(folder, arch, label) {
  const work = mkdtempSync(path.join(tmpdir(), "sona-pack-"));
  try {
    const copy = (name, filter) =>
      cpSync(path.join(root, name), path.join(work, name), { recursive: true, ...(filter && { filter }) });
    const onlyPrograms = (file) => !/(\.d\.ts|\.map|\.tsbuildinfo|\.DS_Store)$/.test(file);

    for (const name of ["package.json", "package-lock.json"]) {
      copy(name);
    }
    // npm wants the package.json of every workspace.
    for (const group of ["apps", "packages"]) {
      for (const name of readdirSync(path.join(root, group))) {
        if (existsSync(path.join(root, group, name, "package.json"))) {
          copy(`${group}/${name}/package.json`);
        }
      }
    }
    for (const name of ["domain", "data", "integrations", "services"]) {
      copy(`packages/${name}/dist`, onlyPrograms);
    }
    copy("packages/data/src/sqlite/migrations", (file) => !/\.ts$/.test(file));
    copy("apps/server/dist", onlyPrograms);
    copy("apps/server/login", onlyPrograms);
    copy("apps/renderer/out", onlyPrograms);
    copy("apps/renderer/public/fonts/PretendardVariable.woff2");
    copy("deploy");

    // Without install scripts. The one file that a script would get comes next.
    run("npm", ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error",
      "--workspace", "@sona/server"], { cwd: work });
    const sqlite = path.join(work, "node_modules", "better-sqlite3");
    for (const name of ["src", "deps", "build"]) {
      rmSync(path.join(sqlite, name), { recursive: true, force: true });
    }
    await sqliteFile(arch, sqlite);

    const time = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
    const changed = read("git", ["status", "--porcelain"]) ? "-changed" : "";
    const name = `${time}-${label ?? `${read("git", ["rev-parse", "--short", "HEAD"])}${changed}`}`;
    writeFileSync(path.join(work, "release.txt"), `${name}\n`);

    mkdirSync(folder, { recursive: true });
    const file = path.join(path.resolve(folder), `${name}.tar.gz`);
    run("tar", ["--no-xattrs", "--uid", "0", "--gid", "0", "-czf", file, "-C", work, "."], {
      env: { ...process.env, COPYFILE_DISABLE: "1" },
    });
    return file;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** Runs a script on the server. The values go in as arguments, never as script text. */
const quote = (value) => `'${value.replaceAll("'", `'\\''`)}'`;
function onServer(server, script, args = [], options = {}) {
  const terminal = options.terminal ? ["-t"] : [];
  run("ssh", [...terminal, server, `bash -c ${quote(script)} sona ${args.map(quote).join(" ")}`], {
    name: "the step on the server",
    ...(options.input !== undefined && { input: options.input, stdio: ["pipe", "inherit", "inherit"] }),
  });
}

/** Sends a file, runs `sudo` with it, and removes it on the server again. */
function sendAndRun(server, file, script, args = []) {
  onServer(
    server,
    `set -eu; umask 077; work=$(mktemp -d); trap 'rm -rf "\${work:?}"' EXIT
     file="$work/sona.tar.gz"; sum=$1; shift; cat > "$file"
     echo "$sum  $file" | sha256sum --check --status || { echo "The file did not come over well." >&2; exit 1; }
     ${script}`,
    [sha256(file), ...args],
    { input: readFileSync(file) },
  );
}

const INSTALL = `mkdir "$work/new"; tar -xzf "$file" -C "$work/new" ./deploy
     [ "$1" = "" ] || sudo bash "$work/new/deploy/server.sh" setup "$1"
     sudo bash "$work/new/deploy/server.sh" install "$file" "$sum"`;

/** The value only goes to the server, over ssh. It is never shown and never in a command. */
function sendKey(server, name, item) {
  const { status, stdout } = spawnSync(
    "security",
    ["find-generic-password", "-s", item, "-a", "sona", "-w"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  const key = stdout?.trim();
  if (status !== 0 || !/^[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error(`There is no such key in the Keychain. It is the item ${item}, account sona.`);
  }
  onServer(server, "sudo sona-admin add-keys", [], { input: `${name}="${key}"\n` });
}

async function build() {
  if (process.versions.modules !== NODE_ABI) {
    throw new Error("Use Node 26: nvm use 26");
  }
  // Without this, programs that were removed long ago would still go to the server.
  for (const name of ["packages/domain", "packages/data", "packages/integrations", "packages/services", "apps/server"]) {
    rmSync(path.join(root, name, "dist"), { recursive: true, force: true });
  }
  run("npm", ["run", "build"]);
}

async function main() {
  if (values.pack) {
    await build();
    console.log(await pack(values.pack, values.arch, values.label));
    return;
  }

  const { server, name } = serverNames();
  if (values.back) {
    onServer(server, "sudo sona-admin rollback");
  } else if (values["voice-key"]) {
    sendKey(server, "AZURE_SPEECH_KEY", "sona-azure-speech");
  } else if (values["claude-key"]) {
    sendKey(server, "ANTHROPIC_API_KEY", "sona-claude-api");
  } else if (values.password) {
    onServer(server, "sudo sona-admin password", [], { terminal: true });
  } else if (values.data) {
    const { createBackup } = await import("../apps/server/dist/backup.js");
    const work = mkdtempSync(path.join(tmpdir(), "sona-data-"));
    try {
      const { file } = await createBackup({ dataDirectory: values.data, backupDirectory: work });
      sendAndRun(server, file, `sudo sona-admin load-data "$file" "$sum" "$@"`, values.replace ? ["--replace"] : []);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  } else {
    run("npm", ["test"]);
    run("npm", ["run", "typecheck"]);
    await build();
    const work = mkdtempSync(path.join(tmpdir(), "sona-release-"));
    try {
      const file = await pack(work, values.arch, values.label);
      sendAndRun(server, file, INSTALL, [values.setup ? name : ""]);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
