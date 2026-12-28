// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useWordLookup } from "../../apps/renderer/lib/use-word-lookup";
import { createWebSonaApi } from "../../apps/renderer/lib/web-api";

const REASON = "There is no credit left for Claude.";
const FOUND = {
  canonicalForm: "봄",
  surface: "봄이에요",
  meaning: "it is spring",
  romanization: "bomieyo",
  pattern: "noun + 이에요",
  register: "Polite",
  sentenceTranslation: "It is spring.",
  grammarExplanation: null,
  wordType: null,
  cacheState: "fresh",
  modelId: "claude-sonnet-5-6",
};
const spring = { anchorElement: document.body, blockId: "block", token: "봄이에요", tokenIndex: 0, sentenceContext: "봄이에요." };
const refused = () => Response.json({ error: { message: REASON } }, { status: 424 });

let answers: Record<string, () => Response | Promise<Response>>;
let sent: Array<[string, any]>;

beforeEach(() => {
  sent = [];
  answers = {
    "reading/lookupWord": () => Response.json({ result: FOUND }),
    "reading/explainGrammar": refused,
    "reading/getWordStudyStatus": () => Response.json({ result: { eligibility: "eligible", reviewCardId: null } }),
    "reading/addToDeck": () => Response.json({ result: { disposition: "created", reviewCardId: "card", message: "Added" } }),
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const method = url.replace("/api/", "");
    sent.push([method, JSON.parse(String(init.body)).input]);
    return answers[method]!();
  });
  window.sona = createWebSonaApi();
});
afterEach(() => {
  delete (window as Partial<Window>).sona;
  vi.unstubAllGlobals();
});

const card = () => sent.find(([method]) => method === "reading/addToDeck")?.[1];

describe("a word when Claude has no answer", () => {
  it("shows the reason, and goes to the deck without the words of the failure", async () => {
    answers["reading/lookupWord"] = refused;
    const { result } = renderHook(() => useWordLookup("en"));
    await act(() => result.current.openLookup(spring));
    expect(result.current.lookupFailure).toBe(REASON);
    await act(() => result.current.requestGrammarExplanation());
    expect(result.current.grammarFailure).toBe(REASON);

    await act(() => result.current.addToDeck());
    expect(card()).toMatchObject({ token: "봄이에요", meaning: null, grammarPattern: null, grammarDetails: null, sentenceTranslation: null });
  });

  it("keeps the meaning when only the grammar failed, and does not save the reason", async () => {
    const { result } = renderHook(() => useWordLookup("en"));
    await act(() => result.current.openLookup(spring));
    await act(() => result.current.requestGrammarExplanation());
    expect(result.current.result).toMatchObject({ meaning: "it is spring", grammarExplanation: null });
    expect(result.current.grammarFailure).toBe(REASON);

    await act(() => result.current.addToDeck());
    expect(card()).toMatchObject({ meaning: "it is spring", grammarDetails: "Polite register." });
  });

  it("does not show a late grammar answer on the next word", async () => {
    let send = () => {};
    answers["reading/explainGrammar"] = () =>
      new Promise((resolve) => {
        send = () => resolve(Response.json({ result: { ...FOUND, grammarExplanation: "A note." } }));
      });
    const { result } = renderHook(() => useWordLookup("en"));
    await act(() => result.current.openLookup(spring));
    let asked: Promise<void>;
    act(() => {
      asked = result.current.requestGrammarExplanation();
    });
    await vi.waitFor(() => expect(sent.at(-1)?.[0]).toBe("reading/explainGrammar"));

    answers["reading/lookupWord"] = () => Response.json({ result: { ...FOUND, surface: "꽃이", meaning: "flower" } });
    await act(() => result.current.openLookup({ ...spring, token: "꽃이" }));
    await act(async () => {
      send();
      await asked;
    });
    expect(result.current.result).toMatchObject({ meaning: "flower", grammarExplanation: null });
    expect(result.current.isLoadingGrammar).toBe(false);
  });
});
