'use client'

// A short notice that does not push the page around. One at a
// time, bottom right, read out by screen readers, gone after a few seconds.
import * as React from 'react'
import { cn } from '@cosmika/ui'
import { CircleAlert, CircleCheck, X } from 'lucide-react'

export type Toast = {
  tone: 'ok' | 'error'
  text: string
  /** A way back, shown as a button next to the text (Undo). */
  action?: { label: string; onAction: () => void }
}

const VISIBLE_MS = 6000
/** A notice with an action stays longer: there is something to decide. */
const VISIBLE_WITH_ACTION_MS = 10000

export function useToast() {
  const [toast, setToast] = React.useState<Toast | null>(null)
  React.useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(
      () => setToast(null),
      toast.action ? VISIBLE_WITH_ACTION_MS : VISIBLE_MS,
    )
    return () => window.clearTimeout(id)
  }, [toast])
  return {
    toast,
    show: React.useCallback((next: Toast) => setToast(next), []),
    dismiss: React.useCallback(() => setToast(null), []),
  }
}

export function ToastRegion({
  toast,
  onDismiss,
  dismissLabel,
}: {
  toast: Toast | null
  onDismiss: () => void
  dismissLabel: string
}) {
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-16 z-50 flex justify-end md:inset-x-auto md:bottom-4 md:right-4">
      {toast ? (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          data-testid="toast"
          className={cn(
            'pointer-events-auto flex max-w-sm animate-slide-up items-start gap-2 rounded-lg border border-input bg-background py-2 pl-2.5 pr-1.5 type-record shadow-md',
          )}
        >
          {toast.tone === 'error' ? (
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-tag-red-fg" aria-hidden />
          ) : (
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          )}
          <span className="min-w-0 flex-1 py-0.5">{toast.text}</span>
          {toast.action ? (
            <button
              type="button"
              onClick={() => {
                onDismiss()
                toast.action!.onAction()
              }}
              data-testid="toast-action"
              className="flex h-10 shrink-0 items-center rounded-md px-2 type-record font-medium text-primary hover:bg-foreground/[0.04] focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary sm:h-6"
            >
              {toast.action.label}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onDismiss}
            aria-label={dismissLabel}
            className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/[0.04] sm:size-6"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
