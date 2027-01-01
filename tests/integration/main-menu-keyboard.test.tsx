// @vitest-environment jsdom

import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { MainMenu } from "../../apps/renderer/components/shell/main-menu.js";

afterEach(cleanup);

it.each([{ key: "ArrowLeft" }, { key: "ArrowRight" }, { key: "ArrowLeft", metaKey: true }])(
  "the browser keeps its keys in the main menu: %o",
  (init) => {
    const onSelect = vi.fn();
    render(<MainMenu activeDestination="library" onSelect={onSelect} />);
    const library = screen.getByRole("link", { name: "Library" });
    library.focus();

    const event = createEvent.keyDown(library, init);
    fireEvent(library, event);
    expect(event.defaultPrevented).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
    expect(library).toHaveFocus();
  },
);
