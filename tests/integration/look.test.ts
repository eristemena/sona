import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const RENDERER = path.resolve(import.meta.dirname, "../../apps/renderer");
const CSS = readFileSync(path.join(RENDERER, "app/globals.css"), "utf8");

/** The colours of one theme. `light-dark(a, b)` holds both. */
function readColours(theme: "paper" | "blackboard") {
  const colours: Record<string, string> = {};
  const root = CSS.slice(CSS.indexOf(":root {"), CSS.indexOf("}", CSS.indexOf(":root {")));

  for (const [, name, value] of root.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    const pair = /light-dark\((#\w+),\s*(#\w+)\)/.exec(value!);
    colours[name!] = pair ? pair[theme === "paper" ? 1 : 2]! : value!;
  }
  return colours;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(one: string, two: string) {
  const [low, high] = [luminance(one), luminance(two)].sort((a, b) => a - b);
  return (high! + 0.05) / (low! + 0.05);
}

function readCode(folder: string): Array<{ file: string; code: string }> {
  return readdirSync(path.join(RENDERER, folder), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => ({
      file: path.join(folder, file),
      // Without comments.
      code: readFileSync(path.join(RENDERER, folder, file), "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ""),
    }));
}

const PAGES = [...readCode("app"), ...readCode("components"), ...readCode("lib")];

function filesWith(pattern: RegExp) {
  return PAGES.filter(({ code }) => pattern.test(code)).map(({ file }) => file);
}

describe.each(["paper", "blackboard"] as const)("contrast on %s", (theme) => {
  const colours = readColours(theme);

  it.each([
    ["ink", "paper"],
    ["ink", "desk"],
    ["ink", "gridlo"],
    ["dim", "paper"],
    ["dim", "desk"],
    ["soft", "paper"],
    ["soft", "desk"],
    ["red", "paper"],
    ["red", "desk"],
    ["btnt", "btn"],
    ["on-hl", "hl"],
    ["on-hl", "bar-text"],
    ["bar-text", "bar"],
  ])("text --%s on --%s has 4.5 : 1", (text, ground) => {
    expect(contrast(colours[text]!, colours[ground]!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["edge", "paper"],
    ["edge", "desk"],
    ["hlb", "paper"],
    ["bar-line", "bar"],
  ])("border --%s on --%s has 3 : 1", (border, ground) => {
    expect(contrast(colours[border]!, colours[ground]!)).toBeGreaterThanOrEqual(3);
  });
});

describe("the code of the pages", () => {
  it("has no colour of its own and no old colour name", () => {
    expect(filesWith(/["'`(\s[:](#[\da-f]{3,8}\b|rgba?\(|hsla?\()/i)).toEqual([]);
    expect(filesWith(/--(bg-|accent|text-|danger|success|warning|border|shadow-soft)/)).toEqual([]);
  });

  it("uses only colours that exist", () => {
    // A size that a page sets for itself is not a colour.
    const sizes = PAGES.flatMap(({ code }) => [...code.matchAll(/\[--([\w-]+):\d/g)].map(([, name]) => name!));
    const known = new Set([...Object.keys(readColours("paper")), ...sizes]);
    const used = PAGES.flatMap(({ code }) => [...code.matchAll(/\(--([\w-]+)\)/g)].map(([, name]) => name!));

    expect([...new Set(used)].filter((name) => !known.has(name))).toEqual([]);
  });

  it("has no round sheet, no gradient and no label in capitals", () => {
    expect(filesWith(/rounded-(2?xl|3xl|lg|\[[\d.]+rem\])/)).toEqual([]);
    // Only a play button is a circle.
    expect(filesWith(/rounded-full/)).toEqual(["components/listen/line-voice.tsx", "components/reading/audio-bar.tsx"]);
    expect(filesWith(/gradient|\buppercase\b/)).toEqual([]);
  });

  it("does not say that the data is on this computer", () => {
    expect(filesWith(/\blocal(ly)?\b(?!host|Storage)/i)).toEqual([]);
  });
});

describe("the fonts", () => {
  const fonts = path.join(RENDERER, "public/fonts");

  // `npm run build` makes this folder.
  it.skipIf(!existsSync(fonts))("come from Sona, each with its licence", () => {
    const css = readFileSync(path.join(fonts, "fonts.css"), "utf8");
    const files = [...css.matchAll(/url\(([^)]+)\)/g)].map(([, url]) => url!);

    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((file) => !/^\.\/(gowun-batang|ibm-plex-sans-kr|nanum-pen-script)-/.test(file))).toEqual([]);
    expect(files.filter((file) => !existsSync(path.join(fonts, file)))).toEqual([]);

    for (const name of ["gowun-batang", "ibm-plex-sans-kr", "nanum-pen-script"]) {
      expect(readFileSync(path.join(fonts, `${name}-LICENSE.txt`), "utf8")).toMatch(/Open Font License/i);
    }
  });
});
