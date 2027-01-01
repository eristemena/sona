import userEvent, { type Options } from "@testing-library/user-event";

/**
 * A learner who presses one button after the other. Each click has its own place, as on a real page. Without that, all
 * are at the same place, and a quick click is then the second tap of a double tap.
 */
export function setupUser(options?: Options) {
  const user = userEvent.setup(options);
  const typeThere = user.type;
  let clientX = 0;
  const click = (target: Element) => {
    clientX += 200;
    return user.pointer([{ target, coords: { clientX } }, { target, keys: "[MouseLeft]", coords: { clientX } }]);
  };

  return Object.assign(user, {
    click,
    /** At the end of the text, as the click of the library does it. */
    async type(field: Element, text: string) {
      await click(field);
      const end = (field as HTMLInputElement).value.length;
      await typeThere(field, text, { skipClick: true, initialSelectionStart: end, initialSelectionEnd: end });
    },
  });
}
