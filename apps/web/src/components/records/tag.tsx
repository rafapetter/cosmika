// The colored tag record screens use for stages, categories and statuses. Ten hues, each a pale fill with darker text of the same hue, so
// a column of tags reads as categories and never as buttons.
import * as React from 'react'
import { cn } from '@cosmika/ui'

export const TAG_COLORS = [
  'gray',
  'sky',
  'blue',
  'purple',
  'pink',
  'red',
  'orange',
  'yellow',
  'green',
  'turquoise',
] as const
export type TagColor = (typeof TAG_COLORS)[number]

// The pairs live in src/app/records.css, one for light and one for dark.
const TONE: Record<TagColor, string> = {
  gray: 'bg-tag-gray text-tag-gray-fg',
  sky: 'bg-tag-sky text-tag-sky-fg',
  blue: 'bg-tag-blue text-tag-blue-fg',
  purple: 'bg-tag-purple text-tag-purple-fg',
  pink: 'bg-tag-pink text-tag-pink-fg',
  red: 'bg-tag-red text-tag-red-fg',
  orange: 'bg-tag-orange text-tag-orange-fg',
  yellow: 'bg-tag-yellow text-tag-yellow-fg',
  green: 'bg-tag-green text-tag-green-fg',
  turquoise: 'bg-tag-turquoise text-tag-turquoise-fg',
}

/** The hues a pipeline walks through, first stage to last. */
const STAGE_SEQUENCE: TagColor[] = ['gray', 'sky', 'blue', 'purple', 'yellow', 'green', 'turquoise', 'pink']

/** The color of the stage at `position`: stable as long as the order is. */
export function stageColor(position: number): TagColor {
  return STAGE_SEQUENCE[position % STAGE_SEQUENCE.length]!
}

/** A stable color for a free-text category, such as a label name. */
export function colorFor(seed: string): TagColor {
  let h = 0
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  // Gray is kept for "nothing here", so categories start at the second hue.
  return TAG_COLORS[1 + (h % (TAG_COLORS.length - 1))]!
}

export function Tag({
  color = 'gray',
  outline,
  wrap,
  className,
  children,
  ...rest
}: {
  color?: TagColor
  /** Dashed, uncolored: "nothing here yet". */
  outline?: boolean
  /** Let a long text run onto a second line instead of being cut with "…". */
  wrap?: boolean
} & React.HTMLAttributes<HTMLSpanElement>) {
  if (wrap) className = cn('h-auto min-h-5 py-0.5 leading-snug', className)
  const inner = <span className={wrap ? 'break-words' : 'truncate'}>{children}</span>
  if (outline) {
    return (
      <span
        className={cn(
          'inline-flex h-5 max-w-full shrink-0 items-center gap-1 rounded-md border border-dashed border-border-strong px-2 type-record leading-none text-muted-foreground',
          className,
        )}
        {...rest}
      >
        {inner}
      </span>
    )
  }
  return (
    <span
      className={cn(
        'inline-flex h-5 max-w-full shrink-0 items-center gap-1 rounded-md px-2 type-record leading-none',
        TONE[color],
        className,
      )}
      {...rest}
    >
      <span className="truncate">{children}</span>
    </span>
  )
}
