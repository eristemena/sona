// @vitest-environment jsdom

import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { SqliteLineExerciseRepository } from "../../packages/data/src/sqlite/line-exercise-repository.js";
import { BOUGHT, createExerciseServer } from "../setup/exercise-server.js";
import { closePages, openPages } from "../setup/real-pages.js";

afterEach(closePages);

const SCROLLS = /(^|[\s:])overflow-y-auto(\s|$)/;
const KEEPS_ROOM = /(^|[\s:])\[scrollbar-gutter:stable\](\s|$)/;

/** The parts of the page that measure their width. */
function watchWidths() {
  const measured = new Set<Element>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = (element: Element) => void measured.add(element);
      disconnect = () => undefined;
    },
  );
  return () => [...measured].filter((element) => element.isConnected);
}

/** The areas around it that can get a scroll bar. A page with exactly the height of its area never scrolls it. */
function areasAround(element: Element) {
  const areas: Element[] = [];
  for (let area = element.parentElement; area; area = area.parentElement) {
    if (SCROLLS.test(area.className) && !area.querySelector(":scope > .h-full")) {
      areas.push(area);
    }
  }
  return areas;
}

// The squares get their size from the width. Without this, a scroll bar makes them smaller, then the text fits, the bar
// goes away, they get larger again, and the page shakes without an end.
it.each([
  ["a lesson", "/lessons/1", false, "Lesson text"],
  ["Today with a lesson", "/", false, "No words to review now. Here is your lesson."],
  ["the end of Review", "/review", false, "No words to review now."],
  ["a card", "/review", true, "우산"],
  ["the answer of a card", "/review", true, "우산", /^Show the meaning/],
  ["Listen and build", "/listen", false, "Listen and build"],
  ["Build from meaning", "/build", false, "Build from meaning"],
] as const)("keeps the room for a scroll bar free: %s", async (_, address, hasCard, name, button?: RegExp) => {
  const server = await createExerciseServer();
  // Claude's own code does not run in this pretend browser, so its answers are saved here. They are in Indonesian.
  const lines = BOUGHT.slice(0, 5);
  const ids = server.heardLines(lines);
  const prepared = new SqliteLineExerciseRepository(server.database);
  lines.forEach((line, index) => prepared.save({ ...line, blockId: ids[index]! }, "id", { answer: line.answer, modelId: "m", tries: 1 }));
  await server.post("settings/setMeaningLanguage", "id");
  await Promise.all(ids.map((id) => server.say(id, "slow")));
  if (hasCard) {
    const { reviewCardId } = server.services.readingSessionService.addToDeck({
      blockId: ids[0]!, token: "우산", canonicalForm: "우산", sentenceContext: "오늘 우산을 샀어요.", meaning: "payung", language: "id",
      grammarPattern: null, grammarDetails: null, romanization: null, sentenceTranslation: null,
    });
    server.database.prepare("UPDATE review_cards SET due_at = 1 WHERE id = ?").run(reviewCardId);
  }
  const measured = watchWidths();
  const page = await openPages(server as never, address);
  await screen.findByRole(name === "Lesson text" ? "group" : "heading", { name });
  if (button) {
    await page.user.click(screen.getByRole("button", { name: button }));
    await screen.findByText("payung");
  }
  if (address === "/build") {
    // The page has its name already while it loads.
    await screen.findByText("Build this line in Korean.");
  }

  const areas = new Set(measured().flatMap(areasAround));
  expect(areas.size).toBeGreaterThan(0);
  expect([...areas].filter((area) => !KEEPS_ROOM.test(area.className)).map((area) => area.className)).toEqual([]);
});
