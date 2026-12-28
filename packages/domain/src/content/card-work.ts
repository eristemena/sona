/** So many cards are in one request. */
export const CARDS_IN_REQUEST = 10

/** Why the work stopped, when some answers could not be used. The page then says what became of the others. */
export const NOT_GOOD_ANSWER = 'Claude could not give a good answer.'

export interface StoppedWork {
  status: 'stopped'
  total: number
  done: number
  /** Null when Sona does not know it, or when it is too old to be true. */
  reason: string | null
}

/** What Claude does with many cards after one tap. The numbers are the cards of this tap. `Job` says more about the tap. */
export type CardWork<Job extends object = object> =
  | { status: 'none' }
  | ({ status: 'writing'; total: number; done: number } & Job)
  | (StoppedWork & Job)

/** Rounded up to a cent, so the real price is not higher. */
export function describePrice(cards: number, priceOfCard: number): string {
  const dollars = cards * priceOfCard
  return dollars < 0.01 ? 'less than $0.01' : `about $${(Math.ceil(dollars * 100 - 1e-9) / 100).toFixed(2)}`
}
