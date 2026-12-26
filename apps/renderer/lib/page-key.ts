/** A key that is meant for the page: the learner does not type, answers no question, and holds nothing down. */
export function isPageKey(event: KeyboardEvent): boolean {
  const target = event.target instanceof Element ? event.target : null
  return !(
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    target?.closest('input:not([type="radio"]), textarea, select, [contenteditable]') ||
    document.querySelector('[role="dialog"], [role="alertdialog"]')
  )
}
