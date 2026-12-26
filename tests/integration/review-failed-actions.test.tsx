// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { endPretendServer, pretendServer, Refusal } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";
import { says } from "../setup/text.js";

const UNREACHABLE = "Sona cannot reach the server. Check that it is running.";
const broken = () => new Refusal(500, "Something went wrong in Sona.");
const noServer = () => new TypeError("Failed to fetch");

afterEach(() => {
  cleanup();
  endPretendServer();
});

function openReview() {
  const review = reviewAnswers([reviewCard("c1", "빵", "bread"), reviewCard("c2", "물", "water")]);
  const server = pretendServer(review.answers);
  const good = { ...review.answers };
  const user = userEvent.setup();
  render(<ReviewScreen {...reviewCalls()} />);
  return { ...review, ...server, good, user };
}

const button = (name: RegExp) => screen.getByRole("button", { name });

async function openAnswer(user: ReturnType<typeof userEvent.setup>, meaning = "bread") {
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
  async function openForm(user: ReturnType<typeof userEvent.setup>) {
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

  it("cannot be lost by a rating", async () => {
    const { user } = openReview();
    await openForm(user);

    expect(button(/^Good/)).toBeDisabled();
    await user.click(button(/cancel/i));
    expect(button(/^Good/)).toBeEnabled();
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
