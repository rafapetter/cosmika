'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import type { AgentBotDTO, AgentBotModel } from '@cosmika/shared'
import { BUILT_IN_AGENT_TOOLS } from '@cosmika/shared'
import {
  Button,
  Checkbox,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@cosmika/ui'
import { Bot, ChevronRight } from 'lucide-react'

import { RecordPage, RecordTitleBar } from '../../../components/records/chrome'
import { RecordFormBody, recordFormRow } from '../../../components/records/form'
import { TableSkeleton } from '../../../components/records/table'
import { ApiError, api } from '../../../lib/api'
import { useStoredSession } from '../../../lib/session-store'
import { AGENT_MODELS, budgetPercent, formatUsd } from '../_models'
import { formatKnowledgeTags, parseKnowledgeTags } from '../knowledge-tags'

export default function AgentBotDetailPage() {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const botId = params.id
  const { session, ready } = useStoredSession()

  const [bot, setBot] = useState<AgentBotDTO | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [knowledgeTags, setKnowledgeTags] = useState('')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [model, setModel] = useState<AgentBotModel>('gpt-5.6-luna')
  const [dailyBudget, setDailyBudget] = useState('10')
  const [threshold, setThreshold] = useState('80')
  const [tools, setTools] = useState<string[]>([])
  const [isActive, setIsActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!session) return
    const b = await api.getAgentBot(session.session.token, session.account.id, botId)
    setBot(b)
    setName(b.name)
    setDescription(b.description ?? '')
    setKnowledgeTags(formatKnowledgeTags(b.knowledgeTags))
    setSystemPrompt(b.systemPrompt)
    setModel(b.model as AgentBotModel)
    setDailyBudget(String(b.dailyBudgetUsd))
    setThreshold(String(b.autoSafeConfidenceThreshold))
    // An empty list means "all built-ins" on the API; show that explicitly.
    setTools(
      b.toolsEnabled.length > 0
        ? b.toolsEnabled.map((x) => x.name)
        : [...BUILT_IN_AGENT_TOOLS],
    )
    setIsActive(b.isActive)
  }, [session, botId])

  useEffect(() => {
    if (!ready) return
    if (!session) {
      router.replace('/sign-in')
      return
    }
    refresh().catch((err) => {
      if (err instanceof ApiError && err.status === 403) {
        setLoadError(t('agentBots.forbidden'))
      } else if (err instanceof ApiError && err.status === 404) {
        router.replace('/agent-bots')
      } else {
        setLoadError(t('auth.generic_error'))
      }
    })
  }, [ready, session, router, refresh, t])

  if (!ready || !session) {
    return (
      <RecordPage>
        <TableSkeleton />
      </RecordPage>
    )
  }
  if (loadError) {
    return (
      <RecordPage>
        <RecordTitleBar icon={Bot} title={t('agentBots.title')} />
        <RecordFormBody>
          <p className="text-sm text-destructive" role="alert">
            {loadError}
          </p>
          <Link href="/agent-bots" className="text-sm text-muted-foreground hover:underline">
            ← {t('agentBots.back_to_list')}
          </Link>
        </RecordFormBody>
      </RecordPage>
    )
  }
  if (!bot) {
    return (
      <RecordPage>
        <TableSkeleton />
      </RecordPage>
    )
  }

  async function onSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !bot) return
    setError(null)
    setSaving(true)
    try {
      await api.updateAgentBot(session.session.token, session.account.id, botId, {
        name,
        description: description || null,
        systemPrompt,
        knowledgeTags: parseKnowledgeTags(knowledgeTags),
        model,
        dailyBudgetUsd: Number(dailyBudget),
        autoSafeConfidenceThreshold: Number(threshold),
        toolsEnabled: tools.map((name) => ({ name })),
        isActive,
      })
      await refresh()
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError(t('agentBots.forbidden'))
      } else {
        setError(t('auth.generic_error'))
      }
    } finally {
      setSaving(false)
    }
  }

  async function onDelete() {
    if (!session) return
    if (!window.confirm(t('agentBots.confirm_delete'))) return
    try {
      await api.deleteAgentBot(session.session.token, session.account.id, botId)
      router.push('/agent-bots')
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError(t('agentBots.forbidden'))
      } else {
        setError(t('auth.generic_error'))
      }
    }
  }

  const budgetPct = budgetPercent(bot.costLast24hUsd, bot.dailyBudgetUsd)

  return (
    <RecordPage>
      <RecordTitleBar
        icon={Bot}
        favoriteLabel={bot.name}
        title={
          <span className="inline-flex min-w-0 items-center gap-1">
            <Link href="/agent-bots" className="shrink-0 text-muted-foreground hover:underline">
              {t('agentBots.title')}
            </Link>
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate">{bot.name}</span>
          </span>
        }
      />
      <RecordFormBody>
        <div className="space-y-1 border-b border-border pb-3">
          <p className="text-xs text-muted-foreground">
            {t('agentBots.cost_last_24h')}: {formatUsd(bot.costLast24hUsd, locale, 4)} /{' '}
            {formatUsd(bot.dailyBudgetUsd, locale)} ({budgetPct}%) · {bot.inboxCount}{' '}
            {t('agentBots.inbox_count')}
          </p>
          <div
            className="h-1 w-full rounded bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={budgetPct}
            aria-label={t('agentBots.cost_last_24h')}
          >
            <div className="h-1 rounded bg-primary" style={{ width: `${budgetPct}%` }} />
          </div>
        </div>

        {error ? (
          <p className="pt-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <form onSubmit={onSave}>
          <div className={recordFormRow}>
            <Label htmlFor="name">{t('agentBots.name')}</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className={recordFormRow}>
            <Label htmlFor="description">{t('agentBots.description')}</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className={recordFormRow}>
            <Label htmlFor="systemPrompt">{t('agentBots.system_prompt')}</Label>
            <Textarea
              id="systemPrompt"
              rows={10}
              required
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />
          </div>
          <div className={recordFormRow}>
            <Label htmlFor="knowledgeTags">{t('agentBots.knowledge_tags')}</Label>
            <Input
              id="knowledgeTags"
              value={knowledgeTags}
              placeholder={t('agentBots.knowledge_tags_placeholder')}
              onChange={(e) => setKnowledgeTags(e.target.value)}
              data-testid="bot-knowledge-tags"
            />
            <p className="text-xs text-muted-foreground">{t('agentBots.knowledge_tags_hint')}</p>
          </div>
          <div className={recordFormRow}>
            <Label htmlFor="model">{t('agentBots.model')}</Label>
            <Select value={model} onValueChange={(v) => setModel(v as AgentBotModel)}>
              <SelectTrigger id="model">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AGENT_MODELS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className={recordFormRow}>
            <Label htmlFor="dailyBudget">{t('agentBots.daily_budget')}</Label>
            <Input
              id="dailyBudget"
              type="number"
              step="0.01"
              min="0"
              value={dailyBudget}
              onChange={(e) => setDailyBudget(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t('agentBots.daily_budget_help')}</p>
          </div>
          <div className={recordFormRow}>
            <Label htmlFor="threshold">{t('agentBots.confidence_threshold')}</Label>
            <Input
              id="threshold"
              type="number"
              step="1"
              min="0"
              max="100"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {t('agentBots.confidence_threshold_hint')}
            </p>
          </div>
          <div className={recordFormRow}>
            <Label>{t('agentBots.tools')}</Label>
            <div className="space-y-1">
              {BUILT_IN_AGENT_TOOLS.map((name) => (
                <label key={name} className="flex min-h-10 items-center gap-2 sm:min-h-0">
                  <Checkbox
                    checked={tools.includes(name)}
                    onCheckedChange={(v) =>
                      setTools((prev) =>
                        v === true ? [...prev, name] : prev.filter((x) => x !== name),
                      )
                    }
                  />
                  {t(`assistantTools.${name}` as never)}
                </label>
              ))}
            </div>
          </div>
          <div className={recordFormRow}>
            <Label>{t('recordUi.status')}</Label>
            <label className="flex min-h-10 items-center gap-2 sm:min-h-0">
              <Checkbox checked={isActive} onCheckedChange={(v) => setIsActive(v === true)} />
              {t('agentBots.is_active')}
            </label>
          </div>

          <div className="flex items-center justify-end py-3">
            <Button type="submit" variant="primary" size="xs" disabled={saving} data-testid="save-bot">
              {saving ? t('common.loading') : t('agentBots.save_changes')}
            </Button>
          </div>
        </form>

        <section className="rounded-md border border-destructive/30 p-3">
          <Button variant="destructive" size="xs" onClick={onDelete} data-testid="delete-bot">
            {t('agentBots.delete')}
          </Button>
        </section>
      </RecordFormBody>
    </RecordPage>
  )
}
