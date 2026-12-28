import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { createWebSonaApi } from "../../apps/renderer/lib/web-api.js";
import { openAddress } from "./address.js";
import { pretendWindow } from "./library.js";
import { pretendMedia } from "./media.js";
import type { Meanings } from "./meanings.js";

/** The whole app in the page, with the real server behind it. Only Claude and the voice are made up. */
export async function openPages(server: Meanings, address: string, { isPhone = false } = {}) {
  /** What the page asked, with its input. */
  const calls: Array<{ method: string; input: any }> = [];
  const broken = new Set<string>();
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const method = url.replace("/api/", "");
    calls.push({ method, input: JSON.parse(String(init.body)).input });
    if (broken.has(method)) {
      throw new TypeError("no network");
    }
    const { status, text } = await server.fetch(url, init).then(async (answer) => ({ status: answer.status, text: await answer.text() }));
    return new Response(text, { status });
  });
  pretendWindow({ isPhone });
  pretendMedia();
  window.sona = createWebSonaApi();
  openAddress(address);
  const user = userEvent.setup({ advanceTimers: (ms) => void (vi.isFakeTimers() && vi.advanceTimersByTime(ms)) });
  const page = render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  return {
    ...page,
    broken,
    calls,
    user,
    inputOf: (method: string) => calls.filter((call) => call.method === method).at(-1)?.input,
    go: (next: string) => openAddress(next),
    /** The language of a text for a screen reader: of the nearest element that says it. */
    langOf: (element: Element) => element.closest("[lang]")?.getAttribute("lang") ?? "en",
  };
}

export function closePages() {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (window as { sona?: unknown }).sona;
}

const INDONESIAN = /\b(arti|akhiran|ini|itu|tentang|kalimat|sopan|payung(nya)?|bahasa|kata|dari|sibuk)\b/i;

/** Each text in the page and its language for a screen reader, where the two do not fit together. */
export function wrongLanguages(root: Element = document.body): string[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const wrong: string[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent!.trim();
    const parent = walker.currentNode.parentElement!;
    if (!text || parent.closest("script, style")) {
      continue;
    }
    const spoken = parent.closest("[lang]:not(html)")?.getAttribute("lang") ?? "en";
    const real = /\p{Script=Hangul}/u.test(text) ? "ko" : INDONESIAN.test(text) ? "id" : /[a-z]/i.test(text) ? "en" : spoken;
    if (spoken !== real) {
      wrong.push(`${spoken}: ${text}`);
    }
  }
  return wrong;
}
