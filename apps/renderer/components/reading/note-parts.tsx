/** Text that is on its way. */
export function GreyLines() {
  return (
    <div aria-hidden="true" className="space-y-3 py-1.5">
      <div className="h-3 bg-(--line)" />
      <div className="h-3 w-3/5 bg-(--line)" />
    </div>
  )
}

/** A meaning in red pen: the longer the text, the smaller. */
export function getPenSize(text: string): string {
  return text.length <= 20
    ? 'text-[40px] desktop:text-[50px]'
    : text.length <= 45
      ? 'text-[32px] desktop:text-[38px]'
      : 'text-[25px] desktop:text-[29px]'
}
