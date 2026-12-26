import { act } from "@testing-library/react";

/** As if the learner typed this address, or opened a bookmark. */
export function openAddress(address: string) {
  act(() => {
    window.history.pushState(null, "", address);
    window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
  });
}
