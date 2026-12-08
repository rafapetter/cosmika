'use client'

import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { useStoredSession } from '../lib/session-store'

import { openCommandMenu } from './command-menu'

export function GlobalSearch({ collapsed = false }: { collapsed?: boolean }) {
  const { session } = useStoredSession()
  const t = useTranslations()
  if (!session) return null
  return <button type="button" onClick={openCommandMenu} aria-label={t('recordUi.search')} data-testid="global-search-trigger" className="flex h-7 w-full items-center gap-2 rounded-lg px-1.5 type-record text-muted-foreground hover:bg-foreground/[0.04]">
    <Search className="size-4 shrink-0" />{!collapsed && <><span className="min-w-0 flex-1 truncate text-left">{t('recordUi.search')}</span><kbd className="text-xs">⌘K</kbd></>}
  </button>
}
