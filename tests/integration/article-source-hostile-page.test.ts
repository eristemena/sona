import { extractArticleSource } from "@sona/domain/content";
import { expect, it } from "vitest";

const FIVE_MB = 5 * 1024 * 1024;

// Each of these kept the old reader busy for seconds with only 200 KB.
it.each([
  "<", "<p ", "<h1", "<!--", "<script ", "<script>", "<style>", "<article>", "<main>", "<body>", "<title>",
  "<br ", "<br" + " ".repeat(5_000), "<meta ", '<meta property="og:title" ', 'property="og:title" content="',
  "<script>></script ", "a ", "a\n ",
])("reads 5 MB of %j quickly", (part) => {
  const started = performance.now();
  extractArticleSource(`<meta ${part.repeat(FIVE_MB / part.length)}`);
  extractArticleSource(`안녕하세요. ${part.repeat(FIVE_MB / part.length)}>`);
  expect(performance.now() - started).toBeLessThan(3_000);
});

it("finds the title and the text, without scripts", () => {
  const page = `<html><head><title>Site</title><meta property="og:title" content="봄 > 겨울"></head><body>menu
    <article class="a"><script>if (a > b) x()</script><p>안녕하세요.</p><STYLE>p{}</STYLE><p>좋아요 &lt;3<br />끝</p></article></body></html>`;
  const { title, text } = extractArticleSource(page);
  expect(title).toBe("봄 > 겨울");
  expect(text.replace(/\s+/g, " ")).toBe("안녕하세요. 좋아요 <3 끝");
});
