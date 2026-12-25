// Starts a release on a copy of the data, logs in and reads the data.
//   node try-release.mjs <release folder> <folder with a copy of the data>
// It uses its own password and no API keys, so it cannot cost money.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [release, data] = process.argv.slice(2).map((value) => path.resolve(value));
const port = 5004;
const address = `http://127.0.0.1:${port}`;
const work = mkdtempSync(path.join(tmpdir(), "sona-try-"));
let sona;

async function post(url, body, cookie) {
  const response = await fetch(`${address}${url}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: address,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${url} answers ${response.status}.`);
  }
  return response;
}

try {
  const password = randomUUID();
  const { hashPassword } = await import(
    pathToFileURL(path.join(release, "apps/server/dist/password.js")).href
  );
  const envFile = path.join(work, "try.env");
  writeFileSync(envFile, `SONA_PASSWORD_HASH="${await hashPassword(password)}"\n`, { mode: 0o600 });

  sona = spawn(process.execPath, ["apps/server/dist/index.js"], {
    cwd: release,
    env: { PATH: process.env.PATH, PORT: port, SONA_DATA_DIR: data, SONA_ENV_FILE: envFile },
    stdio: ["ignore", "ignore", "inherit"],
  });
  let stopped = false;
  sona.once("exit", () => (stopped = true));

  const end = Date.now() + 30_000;
  while (!(await fetch(`${address}/login`).then(({ ok }) => ok, () => false))) {
    if (stopped || Date.now() > end) {
      throw new Error("It does not start.");
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  const login = await post("/api/login", { password });
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const page = await fetch(`${address}/`, { headers: { cookie } });
  if (!page.ok || !(await page.text()).includes("/_next/static/")) {
    throw new Error("The page of the app is missing.");
  }
  const { result: lessons } = await (await post("/api/content/listLibraryItems", {}, cookie)).json();
  if (lessons.length > 0) {
    await post("/api/reading/getReadingSession", { input: lessons[0].id }, cookie);
  }
  await post("/api/review/getQueue", {}, cookie);
  console.log(`Works, with ${lessons.length} lessons.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  sona?.kill("SIGKILL");
  rmSync(work, { recursive: true, force: true });
}
