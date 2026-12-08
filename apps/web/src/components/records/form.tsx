import * as React from 'react'
import { cn } from '@cosmika/ui'

export function RecordFormBody({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'min-h-0 flex-1 overflow-y-auto px-3 py-3 type-record [&_input]:type-record [&_select]:type-record [&_textarea]:type-record [&_input:disabled]:opacity-100 [&_select:disabled]:opacity-100 [&_textarea:disabled]:opacity-100 [&_input:disabled]:text-foreground [&_select:disabled]:text-foreground [&_textarea:disabled]:text-foreground',
        className
      )}
    >
      {children}
    </div>
  )
}

export const recordFormRow =
  'grid gap-2 border-b border-border py-3 sm:grid-cols-record-field sm:items-start [&>label]:pt-1.5 [&>label]:text-xs [&>label]:text-muted-foreground [&>p]:sm:col-start-2'
