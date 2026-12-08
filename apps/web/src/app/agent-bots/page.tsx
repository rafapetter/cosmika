'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import type { AgentBotDTO } from '@cosmika/shared'
import { Button } from '@cosmika/ui'
import { BookOpen, Bot, CircleCheck, Coins, Cpu, FileText, Radio } from 'lucide-react'

import { RecordPage, RecordTitleBar, ViewBar } from '../../components/records/chrome'
import { RecordChip } from '../../components/records/record-chip'
import { HeaderLabel, TableSkeleton, recordTableClass } from '../../components/records/table'
import { Tag } from '../../components/records/tag'
import { ApiError, api } from '../../lib/api'
import { useStoredSession } from '../../lib/session-store'

import { budgetPercent, formatUsd, modelLabel } from './_models'

export default function AgentBotsListPage() {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const { session, ready } = useStoredSession()
  const [bots, setBots] = useState<AgentBotDTO[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    if (!session) return
    setError(null)
    api
      .listAgentBots(session.session.token, session.account.id)
      .then(setBots)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) {
          setError(t('agentBots.forbidden'))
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

  if (!ready || !session) {
    return (
      <RecordPage>
        <TableSkeleton />
      </RecordPage>
    )
  }

  const columns: [typeof Bot, string][] = [
    [Bot, t('agentBots.name')],
    [Cpu, t('agentBots.model')],
    [CircleCheck, t('recordUi.status')],
    [Radio, t('agentBots.inbox_count')],
    // Spend first: it is what the list is checked for. Persona and knowledge
    // are long text and come last, where the row may scroll sideways.
    [Coins, t('agentBots.cost_last_24h')],
    [Coins, t('agentBots.daily_budget')],
    [FileText, t('agentBots.persona')],
    [BookOpen, t('agentBots.knowledge_short')],
  ]

  return (
    <RecordPage>
      <RecordTitleBar icon={Bot} title={t('agentBots.title')}>
        <Button
          variant="primary"
          size="xs"
          onClick={() => router.push('/agent-bots/new')}
          data-testid="create-bot"
        >
          {t('agentBots.create')}
        </Button>
      </RecordTitleBar>
      <ViewBar
        left={
          <span>
            {t('recordUi.all')}{' '}
            <span className="tabular-nums text-muted-foreground">· {bots?.length ?? ''}</span>
          </span>
        }
      />
      <div className="min-h-0 flex-1 overflow-auto">
        {error ? (
          <div className="space-y-2 p-3" role="alert">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="xs" variant="outline" onClick={load}>
              {t('agentBots.retry')}
            </Button>
          </div>
        ) : null}

        {bots === null && !error ? <TableSkeleton /> : null}

        {bots && bots.length === 0 ? (
          <div className="space-y-2 p-3" data-testid="bots-empty">
            <p className="text-sm text-muted-foreground">{t('agentBots.empty')}</p>
            <Button size="xs" variant="outline" onClick={() => router.push('/agent-bots/new')}>
              {t('agentBots.create')}
            </Button>
          </div>
        ) : null}

        {bots && bots.length > 0 ? (
          <table className={recordTableClass}>
            <thead className="sticky top-0 z-20 bg-background">
              <tr>
                {columns.map(([Icon, label], i) => (
                  <th
                    key={label + i}
                    className={i === 0 ? 'sticky left-0 z-10 min-w-52 bg-background' : ''}
                  >
                    <HeaderLabel icon={Icon}>{label}</HeaderLabel>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bots.map((bot) => {
                const pct = budgetPercent(bot.costLast24hUsd, bot.dailyBudgetUsd)
                return (
                  <tr key={bot.id}>
                    <td className="sticky left-0 z-10 bg-background">
                      <Link
                        href={`/agent-bots/${bot.id}`}
                        data-testid={`bot-${bot.id}`}
                        className="inline-flex items-center gap-1 hover:bg-foreground/[0.04] max-md:after:absolute max-md:after:inset-0"
                      >
                        <Bot className="size-3.5 text-muted-foreground" />
                        <RecordChip name={bot.name} />
                      </Link>
                    </td>
                    <td>{modelLabel(bot.model)}</td>
                    <td>
                      <Tag color={bot.isActive ? 'green' : 'gray'}>
                        {t(bot.isActive ? 'agentBots.is_active' : 'agentBots.inactive')}
                      </Tag>
                    </td>
                    <td className="tabular-nums">
                      {bot.inboxCount || (
                        <span className="text-muted-foreground">{t('recordUi.no_channels')}</span>
                      )}
                    </td>
                    <td className="tabular-nums">
                      <div className="flex items-center gap-3">
                        <span>{formatUsd(bot.costLast24hUsd, locale, 4)}</span>
                        <div
                          className="h-1 w-20 rounded bg-muted"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={pct}
                          aria-label={t('agentBots.cost_last_24h')}
                        >
                          <div className="h-1 rounded bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className="tabular-nums">{formatUsd(bot.dailyBudgetUsd, locale)}</td>
                    <td data-testid={`bot-${bot.id}-persona`}>
                      <span className="line-clamp-2 max-w-56 text-muted-foreground">
                        {bot.description || bot.systemPrompt}
                      </span>
                    </td>
                    <td data-testid={`bot-${bot.id}-knowledge`} className="text-muted-foreground">
                      {bot.knowledgeTags.length > 0
                        ? t('agentBots.knowledge_base_tags', {
                            tags: bot.knowledgeTags.join(', '),
                            count: bot.knowledgeArticleCount,
                          })
                        : t('agentBots.knowledge_base_all', { count: bot.knowledgeArticleCount })}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : null}
      </div>
    </RecordPage>
  )
}
