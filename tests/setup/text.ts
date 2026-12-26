/** Finds the smallest element with this full text, also when the Korean parts of it have their own element. */
export const says = (text: string) => (_: string, element: Element | null) =>
  element?.textContent === text && ![...element.children].some((child) => child.textContent === text);
