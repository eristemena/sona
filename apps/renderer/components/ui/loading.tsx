import { cn } from '../../lib/utils'

/** An empty place in the size of what comes, so nothing jumps. */
export function Loading({ className }: { className?: string }) {
  return (
    <div className={cn('after-a-moment', className)} role="status">
      <span className="sr-only">Loading</span>
    </div>
  )
}
