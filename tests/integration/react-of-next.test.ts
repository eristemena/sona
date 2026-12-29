import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { expect, it } from "vitest";

const RENDERER = new URL("../../apps/renderer/", import.meta.url).pathname;

it("the pages use only what the React inside Next has, because the tests run with another one", () => {
  const react = createRequire(`${RENDERER}package.json`)("next/dist/compiled/react") as object;
  const files = globSync("{app,components,lib}/**/*.{ts,tsx}", { cwd: RENDERER });
  const missing = files.flatMap((file) =>
    [...readFileSync(RENDERER + file, "utf8").matchAll(/^import (?!type)[^;'"]*?\{([^}]*)\} from ['"]react['"]/gm)]
      .flatMap(([, names]) => names!.split(","))
      .map((name) => name.trim())
      .filter((name) => name && !name.startsWith("type ") && !(name.split(" ")[0]! in react) && isValue(file, name.split(" ")[0]!))
      .map((name) => `${file}: ${name}`),
  );
  expect(files.length).toBeGreaterThan(50);
  expect(missing).toEqual([]);
});

/** A type stands never in front of a bracket. */
const isValue = (file: string, name: string) => new RegExp(`\\b${name}[<(]`).test(readFileSync(RENDERER + file, "utf8"));
