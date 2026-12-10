import * as React from 'react'
import { Checkbox, cn } from '@cosmika/ui'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

export function SelectBox({ className, ...props }: React.ComponentProps<typeof Checkbox>) {
  return (
    <Checkbox
      {...props}
      className={cn(
        'relative size-3.5 border-muted-foreground after:absolute after:-inset-1.5 max-md:after:-inset-4',
        className
      )}
    />
  )
}

export function HeaderLabel({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
}) {
  return (
    <span className="flex max-w-full items-center gap-1.5 whitespace-nowrap type-record font-medium text-muted-foreground">
      <Icon className="size-4 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  )
}

export function TableSkeleton({ testId = 'record-skeleton' }: { testId?: string }) {
  return (
    <div aria-busy="true" data-testid={testId}>
      <div className="h-8 border-b border-border" />
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="flex h-8 items-center gap-6 border-b border-border px-3">
          <span className="size-3.5 shrink-0 rounded-sm bg-muted" />
          <span
            className="h-4 shrink-0 rounded-md bg-muted"
            style={{ width: `${110 + ((i * 37) % 90)}px` }}
          />
          <span className="h-4 w-28 shrink-0 rounded-md bg-muted" />
          <span
            className="h-4 shrink-0 rounded-md bg-muted"
            style={{ width: `${70 + ((i * 53) % 80)}px` }}
          />
          <span className="hidden h-4 w-40 shrink-0 rounded-md bg-muted sm:block" />
        </div>
      ))}
    </div>
  )
}

export const recordTableClass =
  'w-full border-separate border-spacing-0 whitespace-nowrap type-record [&_th]:h-8 max-md:[&_th]:h-11 [&_th]:border-b [&_th]:border-r [&_th]:border-border [&_th]:px-2 [&_th]:text-left [&_td]:h-8 max-md:[&_td]:h-11 [&_td]:border-b [&_td]:border-r [&_td]:border-border [&_td]:px-2 [&_td]:py-0 [&_td]:max-w-64 [&_td]:truncate [&_td:hover]:outline [&_td:hover]:outline-1 [&_td:hover]:-outline-offset-1 [&_td:hover]:outline-input'

export function FilterChip({
  children,
  onRemove,
  active = true,
  onClick,
}: {
  children: React.ReactNode
  onRemove?: () => void
  active?: boolean
  onClick?: () => void
}) {
  const t = useTranslations()
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1 text-xs',
        active
          ? 'border-primary/10 bg-primary/[0.04] text-primary'
          : 'border-dashed border-input text-muted-foreground'
      )}
    >
      {onClick ? (
        <button type="button" onClick={onClick} aria-pressed={active} className="px-1">
          {children}
        </button>
      ) : (
        <span className="px-1">{children}</span>
      )}
      {onRemove && (
        <button
          type="button"
          aria-label={t('recordUi.remove')}
          onClick={onRemove}
          className="relative flex size-5 items-center justify-center rounded after:absolute after:-inset-3 hover:bg-foreground/[0.04] md:after:hidden"
        >
          <X className="size-3.5" />
        </button>
      )}
    </span>
  )
}

export function FilterStrip({
  children,
  onClear,
}: {
  children: React.ReactNode
  onClear?: () => void
}) {
  const t = useTranslations()
  return (
    <div className="flex h-8 shrink-0 items-center gap-2 overflow-x-auto border-b border-border px-3">
      {children}
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="shrink-0 text-xs text-muted-foreground hover:text-foreground"
        >
          {t('recordUi.clear')}
        </button>
      )}
    </div>
  )
}
