/** The key that does the same as the button. */
export function KeyHint({ children }: { children: string }) {
  return (
    <kbd
      aria-hidden="true"
      className="key-hint hidden rounded-[3px] border border-current px-[7px] py-px font-sans text-[13px] font-medium desktop:inline-block"
    >
      {children}
    </kbd>
  )
}
