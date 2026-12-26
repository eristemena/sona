// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ThemeSettings } from "../../apps/renderer/components/settings/theme-settings.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { PAID_CALLS_PER_DAY, PAID_CALLS_PER_HOUR } from "../../packages/domain/src/settings/paid-limit.js";
import { pretendWindow } from "../setup/library.js";
import { endPretendServer, pretendServer } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const KEY = { configured: true, lastValidatedAt: null, lastValidationState: "idle" };
const STUDY = { roundSize: 5, koreanLevel: "topik-i-core", annotationCacheDays: 14 };

async function openSettings({ isPhone = false, hasLogin = true } = {}) {
  const server = pretendServer({
    "settings/getThemePreference": () => "light",
    "settings/getStudyPreferences": () => ({
      ...STUDY, voiceKeyStatus: KEY, textKeyStatus: KEY, voiceName: "Hyunsu", squares: true, keepPlaying: true, speed: "slow",
    }),
    "settings/saveStudyPreferences": (input: object) => ({ ...STUDY, ...input }),
    "settings/saveReadingPreferences": (input: object) => ({ squares: true, keepPlaying: true, speed: "slow", ...input }),
    "settings/setThemePreference": (mode: string) => ({ mode, resolvedTheme: "dark" }),
  });
  pretendWindow({ isPhone });
  if (!hasLogin) {
    delete (window.sona as { account?: unknown }).account;
  }
  const user = userEvent.setup();
  render(
    <ThemeProvider>
      <ThemeSettings />
    </ThemeProvider>,
  );
  await screen.findByRole("heading", { name: "Reading" });
  return { ...server, user };
}

const group = (name: string) => screen.getByRole("heading", { name }).closest("section")!;
const rowNames = (name: string) => [...group(name).querySelectorAll("[data-row]")].map((row) => row.getAttribute("data-row"));

describe("the groups", () => {
  it("stand in this order, each with its rows", async () => {
    await openSettings();
    expect(screen.getAllByRole("heading").map(({ textContent }) => textContent)).toEqual([
      "Settings", "Reading", "Study", "AI use", "Connections and login",
    ]);
    expect(rowNames("Reading")).toEqual(["Paper", "Squares in lessons", "Keep playing", "Speech speed", "Voice"]);
    expect(rowNames("Study")).toEqual(["First cards on Today", "My Korean level", "Known words"]);
    expect(rowNames("AI use")).toEqual(["Limit for new AI and audio", "Remember word answers", "Saved word answers"]);
    expect(rowNames("Connections and login")).toEqual(["AI for words and grammar", "Voice service", "This device"]);
    expect(screen.getByText("A small number is easier to start")).toBeVisible();
  });

  it("show the limit that the server counts with", async () => {
    await openSettings();
    expect(within(group("AI use")).getByText(`${PAID_CALLS_PER_HOUR} in one hour`)).toBeVisible();
    expect(within(group("AI use")).getByText(`${PAID_CALLS_PER_DAY} in one day`)).toBeVisible();
    expect(within(group("AI use")).getByText("Saved answers and saved audio do not count")).toBeVisible();
  });

  it("have no login and no limit in the desktop app", async () => {
    await openSettings({ hasLogin: false });
    expect(rowNames("Connections")).toEqual(["AI for words and grammar", "Voice service"]);
    expect(rowNames("AI use")).toEqual(["Remember word answers", "Saved word answers"]);
  });
});

describe("a change", () => {
  it("is saved at once, without a Save button", async () => {
    const { requests, user } = await openSettings();
    expect(screen.queryByRole("button", { name: /save/i })).toBeNull();
    await user.click(screen.getByRole("radio", { name: "TOPIK 2" }));
    await user.click(screen.getByRole("switch", { name: "Keep playing" }));
    await waitFor(() =>
      expect(requests).toContainEqual({ method: "settings/saveStudyPreferences", input: { ...STUDY, koreanLevel: "topik-ii-core" } }),
    );
    expect(requests).toContainEqual({ method: "settings/saveReadingPreferences", input: { keepPlaying: false } });
  });

  it.each([
    ["Study", "settings/saveStudyPreferences", "Increase First cards on Today"],
    ["AI use", "settings/saveStudyPreferences", "Increase Remember word answers"],
  ])("in %s that was not saved says so there, and can be tried again", async (name, method, button) => {
    const { answers, requests, user } = await openSettings();
    const works = answers[method]!;
    answers[method] = () => new Error("stopped");
    await user.click(screen.getByRole("button", { name: button }));
    expect(await within(group(name)).findByRole("alert")).toHaveTextContent("Sona cannot reach the server.");

    answers[method] = works;
    const before = requests.length;
    await user.click(within(group(name)).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(requests.length).toBeGreaterThan(before);
  });

  it("of the speech speed is saved before the voice is played", async () => {
    const { answers, requests, user } = await openSettings();
    let finish: (saved: object) => void = () => undefined;
    answers["settings/saveReadingPreferences"] = () => new Promise((resolve) => { finish = resolve; });
    answers["settings/previewVoice"] = () => ({ ok: false, message: "No voice here.", audioDataUrl: null });
    expect(screen.getByRole("radio", { name: "Slow" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Normal" }));
    await user.click(screen.getByRole("button", { name: "Listen" }));
    await waitFor(() => expect(requests).toContainEqual({ method: "settings/saveReadingPreferences", input: { speed: "normal" } }));
    expect(requests.map(({ method }) => method)).not.toContain("settings/previewVoice");
    finish({});
    expect(await screen.findByText("No voice here.")).toBeVisible();
  });

  it("of the speech speed that was not saved says so, and goes back", async () => {
    const { answers, user } = await openSettings();
    answers["settings/saveReadingPreferences"] = () => new Error("stopped");
    await user.click(screen.getByRole("radio", { name: "Normal" }));
    expect(await within(group("Reading")).findByText(/Sona cannot reach the server/)).toBeVisible();
    expect(screen.getByRole("radio", { name: "Slow" })).toBeChecked();
  });

  it("of the paper that was not saved says so in its row", async () => {
    const { answers, user } = await openSettings();
    answers["settings/setThemePreference"] = () => new Error("stopped");
    await user.click(screen.getByRole("radio", { name: "Blackboard" }));
    expect(await within(group("Reading")).findByText(/Sona cannot reach the server/)).toBeVisible();
  });
});

describe("the last choice of the paper", () => {
  it.each([
    [false, "Same as computer"],
    [true, "Same as phone"],
  ])("on a phone %s: %s", async (isPhone, name) => {
    await openSettings({ isPhone });
    expect(screen.getByRole("radio", { name })).toBeInTheDocument();
  });
});
