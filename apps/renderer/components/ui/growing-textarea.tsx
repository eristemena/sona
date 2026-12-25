import { useEffect, useRef, type ComponentPropsWithRef } from 'react'

import { cn } from '../../lib/utils'

/** A text field that is always as high as its text. */
export function GrowingTextarea({ className, ref: outerRef, ...props }: ComponentPropsWithRef<'textarea'>) {
  const ref = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    const element = ref.current
    // Only for a browser that cannot do it itself.
    if (!element || window.CSS?.supports?.('field-sizing', 'content')) {
      return
    }

    const fit = () => {
      element.style.height = 'auto'
      element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [props.value])

  return (
    <textarea
      className={cn('resize-none overflow-hidden [field-sizing:content]', className)}
      ref={(element) => {
        ref.current = element
        if (typeof outerRef === 'function') {
          outerRef(element)
        } else if (outerRef) {
          outerRef.current = element
        }
      }}
      rows={1}
      {...props}
    />
  )
}
