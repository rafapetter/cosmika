'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import type { Route } from 'next'
import { useTranslations } from 'next-intl'
import { Dialog, DialogContent, DialogTitle, cn } from '@cosmika/ui'
import { Search, Plus, FileText } from 'lucide-react'

import { api } from '../lib/api'
import { useStoredSession } from '../lib/session-store'
import { canAccessPath } from '../lib/role-access'

import { NAV } from './nav-items'

export const openCommandMenu = () => window.dispatchEvent(new Event('cosmika:commands'))
type Hit = Awaited<ReturnType<typeof api.search>>['hits'][number]
const PREFIX = {
  contact: '/contacts/',
  conversation: '/conversations/',
  article: '/knowledge-base/',
}
const CREATE = [
  { key: 'conversation', href: '/conversations/new' },
  { key: 'contact', href: '/contacts/new' },
  { key: 'agent', href: '/agent-bots/new' },
  { key: 'flow', href: '/flows?new=1' },
  { key: 'rule', href: '/automation/new' },
]

export function CommandMenu() {
  const t = useTranslations()
  const router = useRouter()
  const { session } = useStoredSession()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [hits, setHits] = React.useState<Hit[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState(false)
  const [active, setActive] = React.useState(0)
  const opener = React.useRef<HTMLElement | null>(null)
  React.useEffect(() => {
    const show = () => {
      opener.current = document.activeElement as HTMLElement
      setQuery('')
      setHits([])
      setActive(0)
      setOpen(true)
    }
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (open) setOpen(false)
        else show()
      }
    }
    window.addEventListener('cosmika:commands', show)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('cosmika:commands', show)
      window.removeEventListener('keydown', key)
    }
  }, [open])
  React.useEffect(() => {
    setHits([])
    setError(false)
    setLoading(false)
    if (!open || !session || query.trim().length < 2) return
    let cancelled = false
    setLoading(true)
    const timer = setTimeout(async () => {
      try {
        const response = await api.search(session.session.token, session.account.id, query.trim())
        if (!cancelled) setHits(response.hits)
      } catch {
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, session, open])
  const matches = (label: string) =>
    label
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .includes(
        query
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '')
          .toLowerCase()
      )
  const role = session?.membership?.role
  // The same rule as the sidebar: admin-only entries for admins, and nothing
  // this role could not open anyway.
  const allowed = (href: string) => canAccessPath(role, href.split('?')[0]!)
  const entries = [
    ...NAV.filter(
      (v) => (!v.adminOnly || role === 'ADMINISTRATOR') && allowed(v.href) && matches(t(v.labelKey))
    ).map((v) => ({
      label: t(v.labelKey),
      href: v.href,
      icon: v.icon,
      group: 'go',
    })),
    ...CREATE.filter((v) => allowed(v.href) && matches(t(`recordUi.${v.key}`))).map((v) => ({
      label: t(`recordUi.${v.key}`),
      href: v.href,
      icon: Plus,
      group: 'create',
    })),
    ...hits.map((v) => ({
      label: v.title,
      subtitle: v.subtitle,
      href: `${PREFIX[v.kind]}${v.id}`,
      icon: FileText,
      group: 'records',
    })),
  ]
  React.useEffect(() => {
    setActive(0)
  }, [query])
  React.useEffect(() => {
    document.getElementById(`command-${active}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active])
  function navigate(index: number) {
    const entry = entries[index]
    if (!entry) return
    setOpen(false)
    router.push(entry.href as Route)
  }
  if (!session) return null
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        closeLabel={t('common.close')}
        aria-describedby={undefined}
        className="flex max-h-command max-w-command flex-col gap-0 overflow-hidden p-0 max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none"
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          opener.current?.focus()
        }}
        data-testid="command-menu"
      >
        <DialogTitle className="sr-only">{t('recordUi.search')}</DialogTitle>
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border pl-3 pr-12">
          <Search className="size-4 text-muted-foreground" />
          <input
            autoFocus
            role="combobox"
            aria-label={t('recordUi.search')}
            aria-expanded={true}
            aria-controls="command-results"
            aria-activedescendant={entries[active] ? `command-${active}` : undefined}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('recordUi.search')}
            data-testid="global-search-input"
            className="h-8 min-w-0 flex-1 bg-transparent type-record outline-none focus-visible:ring-1 focus-visible:ring-primary"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((i) =>
                  Math.max(0, Math.min(entries.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))
                )
              }
              if (e.key === 'Enter') {
                e.preventDefault()
                navigate(active)
              }
            }}
          />
        </div>
        <div
          id="command-results"
          role="listbox"
          aria-label={t('recordUi.search')}
          className="min-h-0 overflow-y-auto p-1"
        >
          {['go', 'create', 'records'].map((group) => (
            <div key={group} role="group" aria-label={t(`recordUi.${group}`)}>
              {entries.some((v) => v.group === group) && (
                <p className="flex h-7 items-center px-2 type-2xs font-semibold text-muted-foreground">
                  {t(`recordUi.${group}`)}
                </p>
              )}
              {entries.map((entry, index) =>
                entry.group !== group ? null : (
                  <button
                    key={entry.href}
                    id={`command-${index}`}
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    onMouseMove={() => setActive(index)}
                    onClick={() => navigate(index)}
                    className={cn(
                      'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left type-record hover:bg-foreground/[0.04] max-md:h-11',
                      index === active && 'bg-foreground/[0.04]'
                    )}
                  >
                    <entry.icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{entry.label}</span>
                    {'subtitle' in entry && typeof entry.subtitle === 'string' && (
                      <span className="ml-auto truncate text-xs text-muted-foreground">
                        {entry.subtitle}
                      </span>
                    )}
                  </button>
                )
              )}
            </div>
          ))}
          {loading && <div aria-busy="true" className="h-8 rounded-md bg-muted" />}
          {error && (
            <p role="alert" className="px-2 py-2 type-record text-destructive">
              {t('recordUi.error')}
            </p>
          )}
          {!loading && !error && !entries.length && (
            <p className="px-2 py-2 type-record text-muted-foreground">{t('recordUi.empty')}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
