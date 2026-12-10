// How a record names itself everywhere it appears, in a table cell or at
// the top of a panel. A thing gets a square mark, a person a round one.
import * as React from 'react'
import { avatarColor, cn, initialsOf } from '@cosmika/ui'

export function RecordMark({
  name,
  shape = 'square',
  size = 'sm',
}: {
  name: string
  shape?: 'square' | 'round'
  size?: 'sm' | 'md'
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-medium uppercase',
        shape === 'square' ? 'rounded-sm' : 'rounded-full',
        size === 'sm' ? 'size-4 type-2xs' : 'size-6 text-xs',
      )}
      // The shared pair gives 4.48:1 at 10px; one step darker clears 4.5:1.
      style={(({ backgroundColor, color }) => ({
        backgroundColor,
        color: color.replace(/ 30%\)$/, ' 26%)'),
      }))(avatarColor(name))}
    >
      {/* The same one letter in the list, on the card and in the panel. */}
      {initialsOf(name).slice(0, 1)}
    </span>
  )
}

/**
 * The mark and the name, as one clickable chip when `onClick` is given. A
 * clickable chip is 24px tall, the smallest comfortable target.
 */
export function RecordChip({
  name,
  shape = 'square',
  onClick,
  className,
  buttonRef,
  ...rest
}: {
  name: string
  shape?: 'square' | 'round'
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  className?: string
  /** Reaches the button, for a caller that needs to focus or track it. */
  buttonRef?: React.Ref<HTMLButtonElement>
} & Omit<React.HTMLAttributes<HTMLElement>, 'onClick'>) {
  const body = (
    <>
      <RecordMark name={name} shape={shape} />
      <span className="truncate">{name}</span>
    </>
  )
  const base =
    'inline-flex h-5 max-w-full items-center gap-1 rounded-md px-1 type-record font-medium text-foreground'
  if (!onClick) {
    return (
      <span className={cn(base, className)} {...rest}>
        {body}
      </span>
    )
  }
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      className={cn(
        base,
        'relative h-6 after:absolute after:-inset-y-2.5 after:inset-x-0 hover:bg-foreground/[0.04] md:after:hidden active:bg-foreground/[0.08] focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary',
        className,
      )}
      {...rest}
    >
      {body}
    </button>
  )
}
