// The frame every record screen shares. A 48px title bar
// (icon, name, primary action), a 40px view bar (what is shown on the left,
// quiet controls on the right), then content that fills the viewport and
// scrolls on its own, with a record panel docked on the right (from the xl
// breakpoint) or laid over the screen (below it).
import * as React from 'react'
import { Button, cn } from '@cosmika/ui'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { SideScrollBox } from '../side-scroll'

import { FavoriteButton } from './favorites'

export function RecordPage({
  panel,
  children,
}: {
  /** The record side panel, when one is open. */
  panel?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    // The shell already has the page's <main>.
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      {panel}
    </div>
  )
}

export function RecordTitleBar({
  icon: Icon,
  title,
  favoriteLabel,
  favoriteHref,
  favorite = true,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: React.ReactNode
  favoriteLabel?: string
  /** The address the star keeps, when the bar belongs to another page than
   * the one open (a list pane beside an open record). Defaults to the page. */
  favoriteHref?: string
  /** No star: a page that is not worth coming back to, such as a create form. */
  favorite?: boolean
  children?: React.ReactNode
}) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-input bg-surface px-3">
      <h1 className="flex min-w-0 items-center gap-1.5 type-record font-semibold tracking-normal">
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{title}</span>
      </h1>
      <div className="flex shrink-0 items-center gap-2">{favorite ? <FavoriteButton title={favoriteLabel ?? title} href={favoriteHref} /> : null}{children}</div>
    </header>
  )
}

export function ViewBar({
  left,
  children,
  scrollOnPhone = true,
}: {
  left: React.ReactNode
  children?: React.ReactNode
  /** Keep a single row and allow horizontal scrolling when space is limited. */
  scrollOnPhone?: boolean
}) {
  const row = (
    <>
      <div className={cn('flex min-w-0 items-center gap-1.5 type-record', scrollOnPhone && 'shrink-0')}>{left}</div>
      {children ? (
        <div className={cn('flex min-w-0 flex-nowrap items-center gap-1', scrollOnPhone && 'shrink-0')}>
          {children}
        </div>
      ) : null}
    </>
  )
  const bar = 'flex h-10 flex-nowrap items-center justify-between gap-x-2 gap-y-1 py-1 pl-3 pr-2'
  // The border belongs to the 40px height, including when the row scrolls.
  if (scrollOnPhone) {
    return (
      <SideScrollBox
        tone="background"
        outerClassName="h-10 shrink-0 border-b border-border"
        className={cn(bar, 'h-full overflow-x-auto')}
      >
        {row}
      </SideScrollBox>
    )
  }
  return <div className={cn(bar, 'shrink-0 border-b border-border')}>{row}</div>
}

/** A quiet control of the view bar: text button, 28px tall. */
export const ViewBarButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<typeof Button> & { active?: boolean }
>(({ className, active, ...props }, ref) => (
  <Button
    ref={ref}
    variant="ghost"
    size="xs"
    className={cn(
      'h-6 gap-1 whitespace-nowrap rounded-lg px-2 type-record font-medium text-muted-foreground hover:bg-foreground/[0.04] [&_svg]:size-3.5',
      active && 'bg-primary/[0.06] text-primary hover:bg-primary/[0.08] hover:text-primary',
      className,
    )}
    {...props}
  />
))
ViewBarButton.displayName = 'ViewBarButton'

/**
 * The record panel. From the xl breakpoint it is docked beside the content;
 * below it, it lies over the screen on a dimmed backdrop that closes it.
 * Focus goes to the title when it opens and back to what opened it when it
 * closes.
 */
export function SidePanel({
  title,
  closeLabel,
  closeTestId = 'record-panel-close',
  onClose,
  footer,
  children,
  ...rest
}: {
  title: React.ReactNode
  closeLabel: string
  closeTestId?: string
  onClose: () => void
  footer?: React.ReactNode
  children: React.ReactNode
} & Omit<React.HTMLAttributes<HTMLElement>, 'title'>) {
  const titleRef = React.useRef<HTMLHeadingElement>(null)
  const panelRef = React.useRef<HTMLElement>(null)
  const titleId = React.useId()
  const [floating, setFloating] = React.useState(false)
  React.useEffect(() => {
    const query = window.matchMedia('(min-width: 1280px)')
    const update = () => setFloating(!query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  // Escape closes the panel, unless a field editor or a dialog is using it.
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const el = e.target as HTMLElement | null
      const overlay = el?.closest('[role="dialog"],[role="menu"]')
      if (overlay && overlay !== panelRef.current) return
      onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Focus in on open, and back out on close. The opener is whatever held
  // focus when the panel mounted. If focus has already gone somewhere else
  // by the time the panel leaves (another panel opened from another
  // control), it is left alone.
  // The opener lives in a ref and is recorded once: in development React
  // runs this effect twice, and the second time the focus is already on the
  // panel's own title, which must not be taken for the opener.
  const openerRef = React.useRef<HTMLElement | null>(null)
  React.useEffect(() => {
    const active = document.activeElement
    if (
      openerRef.current === null &&
      active instanceof HTMLElement &&
      active !== document.body &&
      active !== titleRef.current
    ) {
      openerRef.current = active
    }
    titleRef.current?.focus({ preventScroll: true })
    const panel = panelRef.current
    return () => {
      const opener = openerRef.current
      const wasInside = panel?.contains(document.activeElement)
      queueMicrotask(() => {
        const now = document.activeElement
        if (opener?.isConnected && (now === document.body || (wasInside && panel?.contains(now)))) opener.focus({ preventScroll: true })
      })
    }
  }, [])

  return (
    <>
      <div
        aria-hidden
        onClick={onClose}
        data-testid="record-panel-backdrop"
        className="fixed inset-0 z-30 animate-fade-in bg-scrim xl:hidden"
      />
      <aside
        ref={panelRef}
        role={floating ? 'dialog' : undefined}
        aria-modal={floating || undefined}
        onKeyDown={(e) => {
          if (e.key !== 'Tab' || window.matchMedia('(min-width: 1280px)').matches) return
          const focusable = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]') ?? []).filter((v) => v.getClientRects().length > 0)
          const first = focusable[0], last = focusable[focusable.length - 1]
          if (e.shiftKey && (document.activeElement === first || document.activeElement === titleRef.current)) { e.preventDefault(); last?.focus() }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
        }}
        aria-labelledby={titleId}
        className="fixed inset-y-0 right-0 z-40 flex w-full max-w-panel shrink-0 animate-fade-in flex-col border-l border-input bg-background shadow-md xl:static xl:z-auto xl:w-panel xl:shadow-none"
        {...rest}
      >
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-input bg-surface px-2">
          <h2
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-md outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary"
          >
            {title}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            className="size-11 rounded-lg p-0 text-muted-foreground hover:bg-foreground/[0.04] sm:size-6"
            aria-label={closeLabel}
            onClick={onClose}
            data-testid={closeTestId}
          >
            <X className="size-4" />
          </Button>
        </div>
        <div className="relative min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className="shrink-0 border-t border-border p-3">{footer}</div> : null}
      </aside>
    </>
  )
}

/** A form field of a panel: a 12px label above the control. */
export function PanelField({
  label,
  htmlFor,
  children,
}: {
  label: React.ReactNode
  htmlFor: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  )
}

export function PanelSection({
  title,
  count,
  action,
  children,
}: {
  title: React.ReactNode
  count?: number
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="border-b border-border px-3 py-3 last:border-b-0">
      <div className="mb-1.5 flex h-6 items-center justify-between gap-2 px-1">
        <h2 className="flex items-center gap-1.5 text-xs font-medium tracking-normal text-muted-foreground">
          {title}
          {count !== undefined ? <span className="tabular-nums">{count}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Set when Tab leaves an editor: the next field that takes focus opens in edit too. */
let openNextInEdit = false

/**
 * One field of a record: label on the left, value on the right. With
 * `onSave`, a click on the value, or typing over it while it has focus, turns
 * it into an input; Enter or leaving saves, Escape gives up. Tab saves and
 * opens the next field for editing; Enter and Escape hand focus back to the
 * field, never to the page body.
 */
export function FieldRow({
  icon: Icon,
  label,
  value,
  display,
  onSave,
  inputMode,
  disabled,
  testId,
}: {
  icon?: React.ComponentType<{ className?: string }>
  label: string
  /** The raw value the editor starts from. */
  value?: string | null
  /** What to show when not editing. Defaults to `value`. */
  display?: React.ReactNode
  onSave?: (next: string) => void
  inputMode?: 'text' | 'numeric'
  disabled?: boolean
  testId?: string
}) {
  const t = useTranslations()
  const [editing, setEditing] = React.useState(false)
  // The character that opened the editor by typing over the field.
  const [seed, setSeed] = React.useState<string | null>(null)
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  const returnFocus = React.useRef(false)
  const shown = display ?? (value?.trim() ? value : null)
  // Editable empty fields invite input; read-only fields stay empty.
  const empty = onSave ? (
    <span className="text-muted-foreground">{t('recordUi.fill_in')}</span>
  ) : null

  React.useEffect(() => {
    if (!editing && returnFocus.current) {
      returnFocus.current = false
      window.setTimeout(() => buttonRef.current?.focus(), 0)
    }
  }, [editing])

  function stop(giveFocusBack: boolean) {
    returnFocus.current = giveFocusBack
    setSeed(null)
    setEditing(false)
  }

  return (
    <div className="flex min-h-11 items-center gap-1 sm:min-h-7">
      <span className="flex w-field shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        {Icon ? <Icon className="size-3.5 shrink-0" /> : null}
        <span className="truncate">{label}</span>
      </span>
      {editing && onSave ? (
        <input
          autoFocus
          defaultValue={seed ?? value ?? ''}
          inputMode={inputMode}
          aria-label={label}
          data-testid={testId ? `${testId}-input` : undefined}
          // 16px below sm, so iOS does not zoom the page when the field opens.
          className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-1.5 text-base shadow-sm outline-none focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary sm:h-6 sm:type-record"
          onFocus={(e) => {
            // Typing over a field leaves the caret after the typed character.
            if (seed !== null) e.currentTarget.setSelectionRange(seed.length, seed.length)
          }}
          onBlur={(e) => {
            const next = e.target.value
            setSeed(null)
            setEditing(false)
            if (next !== (value ?? '')) onSave(next)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              returnFocus.current = true
              e.currentTarget.blur()
            } else if (e.key === 'Tab') {
              // Blur saves; the field that gets focus next opens in edit.
              openNextInEdit = true
              window.setTimeout(() => {
                openNextInEdit = false
              }, 0)
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.currentTarget.value = value ?? ''
              stop(true)
            }
          }}
        />
      ) : onSave ? (
        <button
          ref={buttonRef}
          type="button"
          disabled={disabled}
          onClick={() => setEditing(true)}
          onFocus={() => {
            if (openNextInEdit) {
              openNextInEdit = false
              setEditing(true)
            }
          }}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ') return
            e.preventDefault()
            setSeed(e.key)
            setEditing(true)
          }}
          data-testid={testId}
          className="min-h-11 min-w-0 flex-1 truncate rounded-lg px-1.5 text-left type-record hover:bg-foreground/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default disabled:hover:bg-transparent sm:min-h-6"
        >
          {shown ?? empty}
        </button>
      ) : (
        <span className="min-w-0 flex-1 truncate px-1.5 type-record" data-testid={testId}>
          {shown ?? empty}
        </span>
      )}
    </div>
  )
}
