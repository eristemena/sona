// @vitest-environment jsdom

import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createMeanings, wordsOf, type Meanings } from "../setup/meanings.js";
import { closePages, openPages, wrongLanguages } from "../setup/real-pages.js";
import { says } from "../setup/text.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(async () => {
  closePages();
  await server.close();
});

const INDONESIAN = {
  meaning: "payung ini",
  grammarPattern: "akhiran 요",
  grammarDetails: "Sopan. Ini tentang -(으)ㄹ 거예요.",
  sentenceTranslation: "Payungnya bagus, kalimat ini.",
};
const setLanguage = (language: string) => server.api("settings/setMeaningLanguage", language);

async function openAnswer(language: "en" | "id") {
  await setLanguage(language);
  const page = await openPages(server, "/review");
  await page.user.click(await screen.findByRole("button", { name: "Show the meaning" }));
  return page;
}
const showNext = async (user: Awaited<ReturnType<typeof openPages>>["user"]) => user.click(await screen.findByRole("button", { name: "Show the meaning" }));

describe("the answer of a card", () => {
  it("is all in Indonesian, without a sign", async () => {
    server.addCards(["우산이"], INDONESIAN, "id");
    await openAnswer("id");
    for (const text of Object.values(INDONESIAN)) {
      expect(screen.getByText(says(text))).toBeVisible();
    }
    expect(screen.queryByText(/^Still in/)).toBeNull();
    expect(wrongLanguages()).toEqual([]);
  });

  it.each([
    ["id", "en", undefined, "umbrella", "Still in English"],
    ["en", "id", INDONESIAN, "payung ini", "Still in Indonesian"],
  ] as const)("with the switch on %s and only %s shows the other one, with the sign", async (language, side, texts, meaning, sign) => {
    server.addCards(["우산이"], texts, side);
    await openAnswer(language);
    expect(screen.getByText(says(meaning))).toBeVisible();
    expect(screen.getByText(sign)).toBeVisible();
    expect(wrongLanguages()).toEqual([]);
  });

  it("without any text says so, without a sign", async () => {
    server.addCards(["우산이"], null);
    await openAnswer("id");
    expect(screen.getByText("No meaning yet.")).toBeVisible();
    expect(screen.queryByText(/^Still in/)).toBeNull();
  });
});

describe("a card with the sign", () => {
  it("can be rated, known and taken back, and no text changes", async () => {
    const ids = server.addCards(wordsOf(3));
    const { user } = await openAnswer("id");
    const before = ids.map((id) => server.sides(id));
    await user.click(screen.getByRole("button", { name: /^Good/ }));
    await showNext(user);
    await user.click(await screen.findByRole("button", { name: "I know this word" }));
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(server.rowsOf("known_words")).toEqual([]));
    expect(server.rowsOf("review_events")).toHaveLength(1);
    expect(ids.map((id) => server.sides(id))).toEqual(before);
    expect(server.requests).toEqual([]);
  });
});

describe("Edit card", () => {
  it.each([
    ["en", "umbrella", "Only the English text changes."],
    ["id", "payung ini", "Only the Indonesian text changes."],
  ] as const)("changes only the text on the screen, here %s", async (side, meaning, text) => {
    const [id] = server.addCards(["우산이"], side === "id" ? INDONESIAN : undefined, side);
    const { inputOf, user } = await openAnswer("id");
    const before = server.sides(id!);
    await user.click(screen.getByRole("button", { name: "Edit card" }));
    const field = screen.getByLabelText("Meaning");
    expect(field).toHaveValue(meaning);
    for (const name of ["Meaning", "Pattern", "Explanation"]) {
      expect(screen.getByLabelText(name).getAttribute("lang")).toBe(side === "id" ? "id" : null);
    }
    expect(screen.getByText(text)).toBeVisible();

    // The switch changes on the phone while this form is open.
    await setLanguage("en");
    await user.clear(field);
    await user.type(field, "my text");
    await user.click(screen.getByRole("button", { name: "Save card" }));
    expect(await screen.findByText("my text")).toBeVisible();
    expect(inputOf("review/updateCardDetails")).toMatchObject({ language: side });
    expect(server.sides(id!)).toEqual({ ...before, [side]: { ...before[side], meaning: "my text" } });
  });
});

describe("an open round", () => {
  it("stays in its language when the switch changes, also after new cards came, and the next round has the new one", async () => {
    server.addCards(wordsOf(12));
    await server.make("id");
    const { calls, user } = await openAnswer("id");
    expect(screen.getByText(says("arti 낱말1"))).toBeVisible();
    await setLanguage("en");

    for (let index = 1; index <= 5; index += 1) {
      await waitFor(() => expect(screen.getByText(says(`arti 낱말${index}`))).toBeVisible());
      await user.click(screen.getByRole("button", { name: /^Easy/ }));
      if (index < 5) {
        await showNext(user);
      }
    }
    const asked = () => calls.filter(({ method }) => method === "review/getQueue").map(({ input }) => input.language);
    expect(asked()[0]).toBe("chosen");
    expect(new Set(asked().slice(1))).toEqual(new Set(["id"]));

    await user.click(await screen.findByRole("button", { name: /more words/ }));
    await showNext(user);
    expect(await screen.findByText("umbrella")).toBeVisible();
    expect(screen.queryByText(/^Still in/)).toBeNull();
    expect(asked().at(-1)).toBe("chosen");
  });
});
