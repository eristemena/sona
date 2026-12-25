// Copies the fonts to `public/fonts`, unchanged, with their licences and one stylesheet.
// The stylesheet stands next to its fonts, so its addresses work on the web and in the desktop app.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FONTS = {
  "gowun-batang": [400, 700],
  "ibm-plex-sans-kr": [400, 500, 600],
  "nanum-pen-script": [400],
};

const { resolve } = createRequire(import.meta.url);
const to = fileURLToPath(new URL("../public/fonts/", import.meta.url));
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });

let css = "";
for (const [name, weights] of Object.entries(FONTS)) {
  const from = path.dirname(resolve(`@fontsource/${name}/package.json`));
  cpSync(path.join(from, "LICENSE"), path.join(to, `${name}-LICENSE.txt`));

  for (const weight of weights) {
    css += readFileSync(path.join(from, `${weight}.css`), "utf8")
      .replace(/\/\*.*?\*\//gs, "")
      .replace(/, url\([^)]*\.woff\) format\('woff'\)/g, "")
      .replace(/\.\/files\//g, "./");
  }
  for (const [, file] of css.matchAll(new RegExp(`\\./(${name}-[^)]+\\.woff2)`, "g"))) {
    cpSync(path.join(from, "files", file), path.join(to, file));
  }
}

if (/https?:|\.woff\)/.test(css)) {
  throw new Error("The font stylesheet asks for a file that was not copied.");
}
writeFileSync(path.join(to, "fonts.css"), css.replace(/\s*\n\s*/g, ""));
