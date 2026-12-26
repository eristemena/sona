import { Button } from './button'

/** The address is wrong, or what it opened is gone. */
export function MissingPage({
  button,
  children,
  onGo,
  title,
}: {
  button: string
  children: string
  onGo: () => void
  title: string
}) {
  return (
    <>
      <h1 className="title">{title}</h1>
      <p className="mt-4 text-[19px]">{children}</p>
      <Button className="mt-7" onClick={onGo} variant="primary">
        {button}
      </Button>
    </>
  )
}
