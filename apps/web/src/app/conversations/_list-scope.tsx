'use client'

// "Whose conversations": the left side of the 40px view bar. Mine, nobody's
// yet, or everyone's. One menu button, so it fits a 340px column.
import { useTranslations } from 'next-intl'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@cosmika/ui'
import { Check, ChevronDown } from 'lucide-react'

import { ViewBarButton } from '../../components/records/chrome'

export type ListScope = 'ALL' | 'MINE' | 'NONE'

const SCOPES: ListScope[] = ['MINE', 'NONE', 'ALL']
const KEY: Record<ListScope, 'scope_mine' | 'scope_none' | 'scope_all'> = {
  MINE: 'scope_mine',
  NONE: 'scope_none',
  ALL: 'scope_all',
}

export function ScopeSwitcher({
  value,
  count,
  onChange,
}: {
  value: ListScope
  /** Rows loaded for the active scope (not a global total). */
  count?: number
  onChange: (next: ListScope) => void
}) {
  const t = useTranslations()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ViewBarButton
          data-testid="scope-switcher"
          aria-label={t('conversations.scope_label')}
          className="text-foreground"
        >
          {t(`conversations.${KEY[value]}`)}
          {count !== undefined ? (
            <span className="tabular-nums text-muted-foreground">{count}</span>
          ) : null}
          <ChevronDown />
        </ViewBarButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {SCOPES.map((s) => (
          <DropdownMenuItem
            key={s}
            onSelect={() => onChange(s)}
            data-testid={`scope-tab-${s}`}
            className="gap-2"
          >
            <Check className={value === s ? 'size-3.5' : 'size-3.5 opacity-0'} />
            {t(`conversations.${KEY[s]}`)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
