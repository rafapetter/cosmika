'use client'

// A row or a table that scrolls sideways on a phone shows a fade on each side
// that still has more, so a cut label reads as "there is more", not as broken.
import * as React from 'react'
import { cn } from '@cosmika/ui'

export function useSideScroll<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [more, setMore] = React.useState({ start: false, end: false })
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const left = el.scrollWidth - el.clientWidth - el.scrollLeft
      setMore((prev) => {
        const next = { start: el.scrollLeft > 2, end: left > 2 }
        return prev.start === next.start && prev.end === next.end ? prev : next
      })
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(el)
    if (el.firstElementChild) observer?.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', update)
      observer?.disconnect()
    }
  }, [])
  return { ref, more }
}

/** The two fades. Put them in a `relative` box around the scrolling one; `tone` is its background. */
export function SideFades({ more, tone }: { more: { start: boolean; end: boolean }; tone: 'card' | 'background' }) {
  const from = tone === 'card' ? 'from-card' : 'from-background'
  return (
    <>
      <span
        aria-hidden
        data-testid="side-fade-start"
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r to-transparent transition-opacity',
          from,
          more.start ? 'opacity-100' : 'opacity-0',
        )}
      />
      <span
        aria-hidden
        data-testid="side-fade-end"
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l to-transparent transition-opacity',
          from,
          more.end ? 'opacity-100' : 'opacity-0',
        )}
      />
    </>
  )
}

/** A box that scrolls sideways, with the fades already in place. */
export function SideScrollBox({
  className,
  outerClassName,
  tone,
  children,
}: {
  className?: string
  outerClassName?: string
  tone: 'card' | 'background'
  children: React.ReactNode
}) {
  const { ref, more } = useSideScroll<HTMLDivElement>()
  return (
    <div className={cn('relative min-w-0', outerClassName)}>
      <div ref={ref} className={className}>
        {children}
      </div>
      <SideFades more={more} tone={tone} />
    </div>
  )
}
