'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { AgentBotModel, CreateAgentBotInput } from '@cosmika/shared'
import {
  Button,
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
import { AGENT_MODELS } from '../_models'
import { parseKnowledgeTags } from '../knowledge-tags'

export default function NewAgentBotPage() {
  const t = useTranslations()
  const router = useRouter()
  const { session, ready } = useStoredSession()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [knowledgeTags, setKnowledgeTags] = useState('')
  // Starts in the operator's language so the agent answers customers in it too.
  const [systemPrompt, setSystemPrompt] = useState(() => t('agentBots.default_system_prompt'))
  const [model, setModel] = useState<AgentBotModel>('gpt-5.6-luna')
  const [dailyBudget, setDailyBudget] = useState('10')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!ready) {
    return (
      <RecordPage>
        <TableSkeleton />
      </RecordPage>
    )
  }
  if (!session) {
    router.replace('/sign-in')
    return null
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session) return
    const dailyBudgetUsd = Number(dailyBudget)
    if (!Number.isFinite(dailyBudgetUsd) || dailyBudgetUsd < 0) {
      setError(t('auth.generic_error'))
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const body: CreateAgentBotInput = {
        name,
        description: description || null,
        systemPrompt,
        knowledgeTags: parseKnowledgeTags(knowledgeTags),
        model,
        dailyBudgetUsd,
      }
      const bot = await api.createAgentBot(
        session.session.token,
        session.account.id,
        body,
      )
      router.push(`/agent-bots/${bot.id}`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError(t('agentBots.forbidden'))
      } else {
        setError(t('auth.generic_error'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <RecordPage>
      <RecordTitleBar
        favorite={false}
        icon={Bot}
        favoriteLabel={t('agentBots.new_title')}
        title={
          <span className="inline-flex min-w-0 items-center gap-1">
            <Link href="/agent-bots" className="shrink-0 text-muted-foreground hover:underline">
              {t('agentBots.title')}
            </Link>
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate">{t('agentBots.new_title')}</span>
          </span>
        }
      />
      <RecordFormBody>
        <form onSubmit={onSubmit} noValidate>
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
              rows={8}
              required
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t('agentBots.system_prompt_help')}</p>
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
          {error ? (
            <p className="pt-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-3 py-3">
            <Link href="/agent-bots" className="text-sm text-muted-foreground hover:underline">
              ← {t('agentBots.back_to_list')}
            </Link>
            <Button type="submit" variant="primary" size="xs" disabled={submitting}>
              {submitting ? t('common.loading') : t('agentBots.create')}
            </Button>
          </div>
        </form>
      </RecordFormBody>
    </RecordPage>
  )
}
