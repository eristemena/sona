import "@testing-library/jest-dom/vitest";

process.env.TZ = "UTC";

// The tests see the pages as on a computer. Some buttons stand in another place on a phone.
if (typeof document !== "undefined") {
  document.head.append(Object.assign(document.createElement("style"), { textContent: ".tablet\\:hidden { display: none }" }));
}
