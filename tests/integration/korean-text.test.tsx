// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { KoreanText } from "../../apps/renderer/components/ui/korean-text.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer, pretendServer } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";
import { says } from "../setup/text.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const korean = (element: Element) => [...element.querySelectorAll("[lang=ko]")].map(({ textContent }) => textContent);

describe("Korean inside English text", () => {
  it.each([
    ["빵 comes back in 3 days.", ["빵"]],
    ["At the bakery", []],
    ["12월 26일, your 3rd study day.", ["12월 26일"]],
    ["Noun + 을/를 (object)", ["을", "를"]],
    ["집에 가요. and then 물", ["집에 가요", "물"]],
    ["첫 문장, 둘째 문장", ["첫 문장, 둘째 문장"]],
  ])("%s", (text, parts) => {
    const { container } = render(<p><KoreanText>{text}</KoreanText></p>);
    expect(container.textContent).toBe(text);
    expect(korean(container)).toEqual(parts);
  });

  it("is marked in the name of a lesson and its buttons", async () => {
    libraryServer([libraryLesson("a", "Buying 빵")]);
    pretendWindow({ isPhone: false });
    openAddress("/library");
    render(<ContentLibraryScreen />);
    expect(korean(await screen.findByRole("button", { name: "Open Buying 빵" }))).toEqual(["빵"]);
    expect(korean(screen.getByRole("button", { name: "More options for Buying 빵" }))).toEqual(["빵"]);
  });

  it("is marked on a card, and in the text after a rating", async () => {
    const card = reviewCard("c1", "빵", "bread");
    Object.assign(card.back, { grammarPattern: "Noun + 을", grammarDetails: "Use 를 after a vowel.", lessonTitle: "Buying 빵" });
    pretendServer(reviewAnswers([card, reviewCard("c2", "물", "water")]).answers);
    const user = userEvent.setup();
    render(<ReviewScreen {...reviewCalls()} />);

    expect(korean(await screen.findByText(says("You met it in Buying 빵")))).toEqual(["빵"]);
    await user.keyboard(" ");
    expect(korean(screen.getByText(says("Noun + 을")))).toEqual(["을"]);
    expect(korean(screen.getByText(says("Use 를 after a vowel.")))).toEqual(["를"]);
    expect(korean(screen.getByText(says("Buying 빵")))).toEqual(["빵"]);
    await user.keyboard("3");
    expect(korean(await screen.findByText(says("빵 comes back in 3 days.")))).toEqual(["빵"]);
  });
});
