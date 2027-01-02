/** Finds the smallest element with this full text, also when the Korean parts of it have their own element. */
export const says = (text: string) => (_: string, element: Element | null) =>
  element?.textContent === text && ![...element.children].some((child) => child.textContent === text);

/** The name of a link or a button. jsdom puts a space around the mark of a found word, and a browser does not. */
export const named = (name: string) => (found: string) => found.replace(/\s/g, "") === name.replace(/\s/g, "");
