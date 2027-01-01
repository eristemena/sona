import { leaveFor, TODAY } from '../../lib/address'
import { usePageTitle } from '../../lib/use-page-title'
import { MissingPage } from '../ui/missing-page'

export function UnknownPage() {
  usePageTitle('Page not found')

  return (
    <section className="sheet px-5 py-7 tablet:px-10 tablet:py-9">
      <MissingPage href={TODAY} link="Open Today" onGo={() => leaveFor(TODAY)} title="This page does not exist">
        The address is wrong, or it has changed.
      </MissingPage>
    </section>
  )
}
