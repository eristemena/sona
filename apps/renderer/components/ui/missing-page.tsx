import { ButtonLink } from './page-link'

/** The address is wrong, or what it opened is gone. */
export function MissingPage({
  children,
  href,
  link,
  onGo,
  title,
}: {
  children: string
  href: string
  link: string
  onGo: () => void
  title: string
}) {
  return (
    <>
      <h1 className="title">{title}</h1>
      <p className="mt-4 text-[19px]">{children}</p>
      <ButtonLink className="mt-7" href={href} onOpen={onGo} variant="primary">
        {link}
      </ButtonLink>
    </>
  )
}
