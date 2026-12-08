'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import type { AutomationRuleDTO } from '@cosmika/shared'
import {
  Button,
  buttonVariants,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@cosmika/ui'
import { CalendarDays, CircleCheck, Hash, MoreHorizontal, Workflow, Zap } from 'lucide-react'

import { RecordPage, RecordTitleBar, ViewBar } from '../../components/records/chrome'
import { RecordChip } from '../../components/records/record-chip'
import { HeaderLabel, TableSkeleton, recordTableClass } from '../../components/records/table'
import { Tag } from '../../components/records/tag'
import { ApiError, api } from '../../lib/api'
import { useStoredSession } from '../../lib/session-store'

export default function AutomationListPage() {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const { session, ready } = useStoredSession()
  const [rules, setRules] = useState<AutomationRuleDTO[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    if (!session) return
    setError(null)
    api
      .listAutomationRules(session.session.token, session.account.id)
      .then(setRules)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) {
          setError(t('automation.forbidden'))
        } else {
          setError(t('auth.generic_error'))
        }
      })
  }, [session, t])

  useEffect(() => {
    if (!ready) return
    if (!session) {
      router.replace('/sign-in')
      return
    }
    load()
  }, [ready, session, router, load])

  async function toggle(rule: AutomationRuleDTO) {
    if (!session) return
    setBusy(true)
    try {
      await api.updateAutomationRule(session.session.token, session.account.id, rule.id, {
        isActive: !rule.isActive,
      })
      load()
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403
          ? t('automation.forbidden')
          : t('auth.generic_error'),
      )
    } finally {
      setBusy(false)
    }
  }

  if (!ready || !session) {
    return (
      <RecordPage>
        <TableSkeleton />
      </RecordPage>
    )
  }

  const headers: [typeof Workflow, string][] = [
    [Workflow, t('automation.name')],
    [Zap, t('automation.trigger')],
    [Hash, t('recordUi.actions')],
    [CircleCheck, t('recordUi.status')],
    [CalendarDays, t('recordUi.updated')],
  ]

  return (
    <RecordPage>
      <RecordTitleBar icon={Workflow} title={t('automation.title')}>
        <Link
          href="/automation/new"
          className={buttonVariants({ variant: 'primary', size: 'xs' })}
          data-testid="create-rule"
        >
          {t('automation.create')}
        </Link>
      </RecordTitleBar>
      <ViewBar
        left={
          <span>
            {t('recordUi.all')}{' '}
            <span className="tabular-nums text-muted-foreground">· {rules?.length ?? ''}</span>
          </span>
        }
      />
      <div className="min-h-0 flex-1 overflow-auto">
        {error ? (
          <p className="px-3 py-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        {rules === null && !error ? <TableSkeleton /> : null}

        {rules && rules.length === 0 ? (
          <div className="space-y-2 px-3 py-6" data-testid="rules-empty">
            <p className="text-sm text-muted-foreground">{t('automation.empty')}</p>
          </div>
        ) : null}

        {rules && rules.length > 0 ? (
          <table className={recordTableClass}>
            <thead className="sticky top-0 z-20 bg-background">
              <tr>
                {headers.map(([Icon, label], i) => (
                  <th
                    key={label}
                    className={i === 0 ? 'sticky left-0 z-10 min-w-52 bg-background' : ''}
                  >
                    <HeaderLabel icon={Icon}>{label}</HeaderLabel>
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="group">
                  <td className="sticky left-0 z-10 bg-background">
                    {/* Below md the whole name cell answers the tap (the sticky cell is the box). */}
                    <Link
                      href={`/automation/${rule.id}`}
                      data-testid={`rule-${rule.id}`}
                      className="max-md:after:absolute max-md:after:inset-0"
                    >
                      <RecordChip name={rule.name} />
                    </Link>
                  </td>
                  <td>
                    <Tag color="purple">{t(`automation.trigger_${rule.triggerEvent}`)}</Tag>
                  </td>
                  <td className="tabular-nums">{rule.actions.length}</td>
                  <td>
                    <Tag color={rule.isActive ? 'green' : 'gray'}>
                      {t(rule.isActive ? 'automation.is_active' : 'recordUi.paused')}
                    </Tag>
                  </td>
                  <td className="tabular-nums">
                    {new Date(rule.updatedAt).toLocaleDateString(locale)}
                  </td>
                  <td>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="xs"
                          variant="ghost"
                          aria-label={t('recordUi.options')}
                          data-testid={`rule-menu-${rule.id}`}
                          className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 max-sm:min-h-10 max-sm:min-w-10 max-sm:opacity-100"
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          disabled={busy}
                          data-testid={`rule-toggle-${rule.id}`}
                          onSelect={() => void toggle(rule)}
                        >
                          {t(rule.isActive ? 'recordUi.pause' : 'recordUi.activate')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
    </RecordPage>
  )
}
