export type EditView = 'text' | 'list'

/** Only on this device, as a phone and a computer can want different ones. */
const KEY = 'sona-edit-as'

export function readEditView(): EditView {
  try {
    return localStorage.getItem(KEY) === 'list' ? 'list' : 'text'
  } catch {
    return 'text'
  }
}

export function saveEditView(view: EditView) {
  try {
    localStorage.setItem(KEY, view)
  } catch {
    // Then the next lesson opens as text again.
  }
}
