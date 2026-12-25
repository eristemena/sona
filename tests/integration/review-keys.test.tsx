// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { endPretendServer, pretendServer } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";

let review: ReturnType<typeof reviewAnswers>;
let user: ReturnType<typeof userEvent.setup>;

beforeEach(async () => {
  review = reviewAnswers([
    reviewCard("c1", "빵", "bread"),
    reviewCard("c2", "물", "water"),
    reviewCard("c3", "집", "house"),
  ]);
  pretendServer(review.answers);
  user = userEvent.setup();
  render(<ReviewScreen {...reviewCalls()} />);
  await screen.findByRole("heading", { name: "빵" });
});

afterEach(() => {
  cleanup();
  endPretendServer();
});

describe("keys in Review", () => {
  it("can do a whole review without the mouse", async () => {
    for (const [key, word, meaning] of [
      ["1", "빵", "bread"],
      ["3", "물", "water"],
      ["4", "집", "house"],
    ] as const) {
      await screen.findByRole("heading", { name: word });
      await user.keyboard(" ");
      await screen.findByText(meaning);
      await user.keyboard(key);
    }

    expect(await screen.findByText("Three words done.")).toBeVisible();
    expect(review.saved).toEqual([
      { reviewCardId: "c1", rating: "again" },
      { reviewCardId: "c2", rating: "good" },
      { reviewCardId: "c3", rating: "easy" },
    ]);
  });

  it("2 is Hard", async () => {
    await user.keyboard(" 2");
    await waitFor(() => expect(review.saved).toEqual([{ reviewCardId: "c1", rating: "hard" }]));
  });

  it("opens with space when nothing has the focus, and does not move the page", async () => {
    (document.activeElement as HTMLElement).blur();
    expect(fireEvent.keyDown(document.body, { key: " " })).toBe(false);
    expect(screen.getByText("bread")).toBeVisible();
  });

  it("does not rate a closed card", async () => {
    await user.keyboard("3");
    expect(review.saved).toEqual([]);
  });

  it("space does not rate, also not right after the answer opened", async () => {
    await user.keyboard("   ");
    expect(screen.getByText("bread")).toBeVisible();
    expect(review.saved).toEqual([]);
  });

  it("rates once for a held key, two quick keys, or a key with Cmd, Ctrl or Alt", async () => {
    await user.keyboard(" ");
    for (const extra of [{ repeat: true }, { metaKey: true }, { ctrlKey: true }, { altKey: true }]) {
      fireEvent.keyDown(document.body, { key: "3", ...extra });
    }
    expect(review.saved).toEqual([]);

    fireEvent.keyDown(document.body, { key: "3" });
    fireEvent.keyDown(document.body, { key: "3" });
    fireEvent.keyDown(document.body, { key: "3", repeat: true });
    await screen.findByRole("heading", { name: "물" });
    expect(review.saved).toHaveLength(1);
  });

  it("works when a rating has the focus, and space presses that button", async () => {
    await user.keyboard(" ");
    screen.getByRole("button", { name: /^Hard/ }).focus();
    await user.keyboard("4");
    await screen.findByRole("heading", { name: "물" });

    await user.keyboard(" ");
    screen.getByRole("button", { name: /^Hard/ }).focus();
    await user.keyboard(" ");
    await screen.findByRole("heading", { name: "집" });
    expect(review.saved.map(({ rating }) => rating)).toEqual(["easy", "hard"]);
  });

  it("types in the card form and does not rate", async () => {
    await user.keyboard(" ");
    await user.click(screen.getByRole("button", { name: "Edit card" }));
    await user.type(screen.getByLabelText("Meaning"), " 3");
    expect(screen.getByLabelText("Meaning")).toHaveValue("bread 3");

    (document.activeElement as HTMLElement).blur();
    await user.keyboard("3");
    expect(review.saved).toEqual([]);
    expect(screen.getByLabelText("Meaning")).toBeVisible();
  });

  it("does nothing while a question is open", async () => {
    const question = document.body.appendChild(document.createElement("div"));
    question.setAttribute("role", "dialog");
    fireEvent.keyDown(document.body, { key: " " });
    expect(screen.queryByText("bread")).toBeNull();

    question.remove();
    fireEvent.keyDown(document.body, { key: " " });
    expect(screen.getByText("bread")).toBeVisible();
  });
});
