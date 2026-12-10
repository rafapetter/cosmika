'use client'

// Confirmation for an action a record screen should not take on one click
// (publish, delete, bulk changes): @cosmika/ui Dialog, never window.confirm.

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@cosmika/ui'

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
  testId = 'confirm-dialog-confirm',
}: {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  destructive?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
  testId?: string
}) {
  const t = useTranslations()
  // The dialog is opened from code (a menu item, a bulk bar), not from a
  // Radix trigger, so Radix has nowhere to send focus back to. Remember what
  // held focus when it opened and return there.
  // Read during the render that opens it: by the time an effect runs, the
  // dialog's own focus trap has already moved focus inside.
  const opener = React.useRef<HTMLElement | null>(null)
  const wasOpen = React.useRef(false)
  if (open && !wasOpen.current && typeof document !== 'undefined') {
    const active = document.activeElement
    opener.current = active instanceof HTMLElement && active !== document.body ? active : null
  }
  wasOpen.current = open
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent
        closeLabel={t('common.close')}
        onCloseAutoFocus={(e) => {
          if (opener.current?.isConnected) {
            e.preventDefault()
            opener.current.focus()
          }
          opener.current = null
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} className="max-sm:min-h-11">
            {t('common.cancel')}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            onClick={onConfirm}
            disabled={busy}
            className="max-sm:min-h-11"
            data-testid={testId}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
