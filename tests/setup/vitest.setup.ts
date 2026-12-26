import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

process.env.TZ = "UTC";

// The tests see the pages as on a computer. Some buttons stand in another place on a phone.
if (typeof document !== "undefined") {
  document.head.append(Object.assign(document.createElement("style"), { textContent: ".tablet\\:hidden { display: none }" }));
}

// Every test starts on Today. The address of the page before does not count.
if (typeof document !== "undefined") {
  const { history } = window;
  afterEach(() => {
    history.replaceState(null, "", "/");
    window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
  });
}
