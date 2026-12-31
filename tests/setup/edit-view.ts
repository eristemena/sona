import { vi } from "vitest";

/** This device chose Text or List in Edit lesson. (Node has its own `localStorage`, that needs a file.) */
export function chooseEditView(view?: "text" | "list"): Map<string, string> {
  const saved = new Map<string, string>(view ? [["sona-edit-as", view]] : []);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  });
  return saved;
}
