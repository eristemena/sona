import { vi } from "vitest";

import { createWebSonaApi } from "../../apps/renderer/lib/web-api.js";

/** An answer of the server that is not good. */
export class Refusal {
  constructor(
    readonly status: number,
    readonly message: string,
  ) {}
}

export const loginEnded = new Refusal(401, "Log in to Sona first.");

type Answer = (input: any) => unknown;

/**
 * The real `window.sona` of the browser with a pretend server behind it.
 * An answer is a value, a `Refusal`, or an error for "cannot be reached".
 */
export function pretendServer(answers: Record<string, Answer>) {
  const openedPages: string[] = [];
  const requests: Array<{ method: string; input: any }> = [];
  /** Which version the server has, and how often the page was loaded again. */
  const version: { current: string | null; loads: number } = { current: null, loads: 0 };

  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const method = url.replace("/api/", "");
    const { input } = JSON.parse(String(init.body));
    requests.push({ method, input });
    const answer = await (answers[method] ?? (() => new Refusal(500, "Not pretended.")))(input);
    if (answer instanceof Error) {
      throw answer;
    }
    return answer instanceof Refusal
      ? Response.json({ error: { message: answer.message } }, { status: answer.status })
      : Response.json({ result: answer }, version.current ? { headers: { "x-sona-version": version.current } } : {});
  });

  // jsdom does not let anyone replace `location`, so the window gets a small coat.
  const real = window;
  const location = {
    replace: (page: string) => openedPages.push(page),
    reload: () => void (version.loads += 1),
    hostname: "localhost",
    protocol: "http:",
    get pathname() {
      return real.location.pathname;
    },
    get search() {
      return real.location.search;
    },
  };
  vi.stubGlobal(
    "window",
    new Proxy(real, {
      get(target, key) {
        if (key === "location") {
          return location;
        }
        const value = Reflect.get(target, key);
        return typeof value === "function" && /^[a-z]/.test(String(key)) ? value.bind(target) : value;
      },
    }),
  );
  window.sona = createWebSonaApi();

  return { answers, openedPages, requests, version };
}

export function endPretendServer() {
  vi.unstubAllGlobals();
  delete (window as { sona?: unknown }).sona;
}
