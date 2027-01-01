// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { endPretendServer, pretendServer, Refusal } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";
import { setupUser } from "../setup/taps.js";
import { says } from "../setup/text.js";

const UNREACHABLE = "Sona cannot reach the server. Check that it is running.";
const broken = () => new Refusal(500, "Something went wrong in Sona.");
const noServer = () => new TypeError("Failed to fetch");

afterEach(() => {
  cleanup();
  endPretendServer();
});

function openReview(cards = [reviewCard("c1", "빵", "bread"), reviewCard("c2", "물", "water")]) {
  const review = reviewAnswers(cards);
  const server = pretendServer(review.answers);
  const good = { ...review.answers };
  const user = setupUser();
  render(<ReviewScreen {...reviewCalls()} />);
  return { ...review, ...server, good, user };
}

const button = (name: RegExp) => screen.getByRole("button", { name });

async function openAnswer(user: ReturnType<typeof setupUser>, meaning = "bread") {
  await user.click(await screen.findByRole("button", { name: /^Show the meaning/ }));
  await screen.findByText(meaning);
}

/** Lets everything that was started come to an end. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("a rating that is not saved", () => {
  for (const [name, failure, reason] of [
    ["the server has a problem", broken, "Your rating was not saved."],
    ["the server cannot be reached", noServer, UNREACHABLE],
  ] as const) {
    it(`${name}: an error, and the card can be rated again`, async () => {
      const { answers, good, saved, user } = openReview();
      await openAnswer(user);

      answers["review/submitRating"] = failure;
      if (failure === noServer) {
        answers["review/getQueue"] = failure;
      }
      await user.click(button(/^Good/));

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(reason);
      expect(alert).toHaveTextContent(/choose your rating again/i);
      await settle();
      expect(screen.getByText("bread")).toBeVisible();
      expect(button(/^Good/)).toBeEnabled();

      Object.assign(answers, good);
      await user.click(button(/^Good/));

      expect(await screen.findByText(says("빵 comes back in 3 days."))).toBeVisible();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(saved).toEqual([{ reviewCardId: "c1", rating: "good" }]);
      expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
      expect(screen.queryByText("water")).toBeNull();
    });
  }

  it("was already reviewed: says so on the next card", async () => {
    const { answers, take, user } = openReview();
    await openAnswer(user);

    take("c1");
    answers["review/submitRating"] = () => new Refusal(409, "This card was already reviewed.");
    await user.click(button(/^Good/));

    expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("This card was already reviewed.");
    expect(screen.getByRole("alert")).not.toHaveTextContent(/again/i);
    expect(screen.queryByText("water")).toBeNull();
  });
});

it("a saved rating does not bring the card back when the next cards cannot be loaded", async () => {
  const { answers, saved, user } = openReview();
  await openAnswer(user);

  answers["review/getQueue"] = noServer;
  await user.click(button(/^Good/));

  expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
  await settle();
  expect(screen.queryByRole("heading", { name: "빵" })).toBeNull();
  expect(saved).toHaveLength(1);
});

describe("the card form", () => {
  async function openForm(user: ReturnType<typeof setupUser>) {
    await openAnswer(user);
    await user.click(button(/edit card/i));
    const field = screen.getByLabelText("Meaning");
    await user.clear(field);
    await user.type(field, "loaf");
  }

  for (const [name, failure, reason] of [
    ["a problem", broken, "The card was not saved."],
    ["no server", noServer, UNREACHABLE],
  ] as const) {
    it(`stays open with its text and the reason: ${name}`, async () => {
      const { answers, good, user } = openReview();
      await openForm(user);

      answers["review/updateCardDetails"] = failure;
      await user.click(button(/save card/i));

      expect(await screen.findByRole("alert")).toHaveTextContent(reason);
      expect(screen.getByLabelText("Meaning")).toHaveValue("loaf");

      Object.assign(answers, good);
      await user.click(button(/save card/i));
      expect(await screen.findByText("loaf")).toBeVisible();
      expect(screen.queryByLabelText("Meaning")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
    });
  }

  describe("of a card that is gone", () => {
    const GONE = "This card is not there any more.";
    /** Another tab changed the sentence of the first card, so the card is lost. */
    async function saveGoneCard(cards = [reviewCard("c1", "빵", "bread"), reviewCard("c2", "물", "water")]) {
      const review = openReview(cards);
      await openForm(review.user);
      await review.user.type(screen.getByLabelText("Pattern"), "noun");
      await review.user.type(screen.getByLabelText("Explanation"), "my note");
      review.take("c1");
      review.answers["review/updateCardDetails"] = () => new Refusal(404, GONE);
      await review.user.click(button(/save card/i));
      await screen.findByRole("alert");
      return review;
    }

    it("says so, and the text stays so it can be copied", async () => {
      await saveGoneCard();
      await settle();
      const alert = screen.getByRole("alert");
      expect(within(alert).getByText(GONE)).toBeVisible();
      expect(within(alert).getByText("It cannot be saved. Copy your new text.")).toBeVisible();
      expect(screen.getByLabelText("Meaning")).toHaveValue("loaf");
      expect(screen.getByLabelText("Pattern")).toHaveValue("noun");
      expect(screen.getByLabelText("Explanation")).toHaveValue("my note");
      // A reload would end the round and lose the text.
      expect(screen.queryByRole("button", { name: /reload|try again/i })).toBeNull();
    });

    it.each([
      ["Cancel", () => button(/cancel/i)],
      // Only on a phone, so it is hidden here. The other "Edit card" is disabled now.
      ["the way back", () => screen.getAllByRole("button", { name: "Edit card", hidden: true })[0]!],
    ])("then %s opens the next card", async (_name, find) => {
      const { user } = await saveGoneCard();
      expect(find()).toBeEnabled();
      await user.click(find());
      await user.click(button(/discard changes/i));
      expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
      expect(screen.queryByText("water")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
      await settle();
      expect(screen.queryByRole("heading", { name: "빵" })).toBeNull();
    });

    it("still opens the next card when another try could not reach the server", async () => {
      const { answers, user } = await saveGoneCard();
      answers["review/updateCardDetails"] = noServer;
      await user.click(button(/save card/i));
      expect(await screen.findByText(UNREACHABLE)).toBeVisible();
      await user.click(button(/cancel/i));
      await user.click(button(/discard changes/i));
      expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
    });

    it("ends the round when it was the last card", async () => {
      const { user } = await saveGoneCard([reviewCard("c1", "빵", "bread")]);
      await user.click(button(/cancel/i));
      await user.click(button(/discard changes/i));
      expect(await screen.findByText("No words to review now.")).toBeVisible();
      expect(screen.queryByRole("heading", { name: "빵" })).toBeNull();
    });
  });

  it("Cancel after another problem keeps the card", async () => {
    const { answers, user } = openReview();
    await openForm(user);
    answers["review/updateCardDetails"] = broken;
    await user.click(button(/save card/i));
    await screen.findByRole("alert");
    await user.click(button(/cancel/i));
    await user.click(button(/discard changes/i));
    await settle();
    expect(screen.getByRole("heading", { name: "빵" })).toBeVisible();
    expect(screen.getByText("bread")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("cannot be lost by a rating", async () => {
    const { user } = openReview();
    await openForm(user);

    expect(button(/^Good/)).toBeDisabled();
    await user.click(button(/cancel/i));
    await user.click(button(/discard changes/i));
    await waitFor(() => expect(button(/^Good/)).toBeEnabled());
  });
});

describe("known words", () => {
  it("a failure keeps the answer open and can be tried again", async () => {
    const { answers, good, user } = openReview();
    await openAnswer(user);

    answers["review/markKnownWord"] = broken;
    await user.click(button(/i know this word/i));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This word was not saved.");
    expect(alert).toHaveTextContent("Try again.");
    expect(screen.getByText("bread")).toBeVisible();

    Object.assign(answers, good);
    await user.click(button(/i know this word/i));
    expect(await screen.findByText(says("You know 빵. It does not come back."))).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a failed undo keeps the undo button", async () => {
    const { answers, good, user } = openReview();
    await openAnswer(user);
    await user.click(button(/i know this word/i));

    answers["review/clearKnownWord"] = noServer;
    await user.click(await screen.findByRole("button", { name: /undo/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(UNREACHABLE);
    Object.assign(answers, good);
    await user.click(screen.getByRole("button", { name: /undo/i }));

    expect(await screen.findByRole("heading", { name: "빵" })).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.queryByText("bread")).toBeNull();
  });
});
