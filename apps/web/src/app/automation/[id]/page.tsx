'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import type {
  AutomationDryRunResult,
  AutomationRuleDTO,
} from '@cosmika/shared'
import { Button, Input } from '@cosmika/ui'
import { Workflow } from 'lucide-react'

import { RecordPage, RecordTitleBar } from '../../../components/records/chrome'
import { RecordFormBody } from '../../../components/records/form'
import { TableSkeleton } from '../../../components/records/table'

import { ApiError, api } from '../../../lib/api'
import { apiErrorText } from '../../../lib/api-error'
import { useStoredSession } from '../../../lib/session-store'
import { ConfirmDialog } from '../../../components/records/confirm-dialog'
import { RuleForm } from '../_form'

export default function EditAutomationRulePage() {
  const t = useTranslations()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = params?.id
  const { session, ready } = useStoredSession()
  const [rule, setRule] = useState<AutomationRuleDTO | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [convoId, setConvoId] = useState('')
  const [dry, setDry] = useState<AutomationDryRunResult | null>(null)
  const [dryError, setDryError] = useState<string | null>(null)

  useEffect(() => {
    if (!ready) return
    if (!session) {
      router.replace('/sign-in')
      return
    }
    if (!id) return
    api
      .getAutomationRule(session.session.token, session.account.id, id)
      .then(setRule)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) {
          setError(t('automation.forbidden'))
        } else if (err instanceof ApiError && err.status === 404) {
          router.replace('/automation')
        } else {
          setError(t('auth.generic_error'))
        }
      })
  }, [ready, session, id, router, t])

  if (!ready || !session || !rule) {
    return (
      <RecordPage>
        {error ? (
          <div className="space-y-2 px-3 py-3" role="alert">
            <p className="text-sm text-destructive">{error}</p>
            <Link href="/automation" className="text-sm text-muted-foreground hover:underline">
              ← {t('automation.back_to_list')}
            </Link>
          </div>
        ) : (
          <TableSkeleton />
        )}
      </RecordPage>
    )
  }

  async function doDelete() {
    if (!session || !rule) return
    setConfirmDelete(false)
    try {
      await api.deleteAutomationRule(session.session.token, session.account.id, rule.id)
      router.replace('/automation')
    } catch {
      setError(t('auth.generic_error'))
    }
  }

  return (
    <RecordPage>
      <RecordTitleBar
        icon={Workflow}
        title={
          <>
            <Link href="/automation" className="text-muted-foreground hover:underline">
              {t('automation.title')}
            </Link>{' '}
            / {rule.name}
          </>
        }
        favoriteLabel={rule.name}
      />
      <RecordFormBody>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <RuleForm
        initial={rule}
        submitting={submitting}
        onSubmit={async (values) => {
          setSubmitting(true)
          setError(null)
          try {
            const updated = await api.updateAutomationRule(
              session.session.token,
              session.account.id,
              rule.id,
              values,
            )
            setRule(updated)
          } catch (err) {
            if (err instanceof ApiError && err.status === 403) {
              setError(t('automation.forbidden'))
            } else {
              setError(t('auth.generic_error'))
            }
          } finally {
            setSubmitting(false)
          }
        }}
        onDelete={() => setConfirmDelete(true)}
      />

      <section
        className="max-w-3xl space-y-3 py-3"
        data-testid="dry-run"
      >
        <h2 className="text-xs font-medium text-muted-foreground">
          {t('automation.dry_run_title')}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t('automation.dry_run_help')}
        </p>
        <div className="flex gap-2">
          <Input
            value={convoId}
            onChange={(e) => setConvoId(e.target.value)}
            aria-label={t('automation.dry_run_title')}
            className="flex-1 max-sm:min-h-10"
            placeholder="cmp_..."
            data-testid="dry-run-id"
          />
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="max-sm:min-h-10"
            onClick={async () => {
              setDry(null)
              setDryError(null)
              try {
                const result = await api.dryRunAutomationRule(
                  session.session.token,
                  session.account.id,
                  rule.id,
                  convoId,
                )
                setDry(result)
              } catch (err) {
                setDryError(
                  apiErrorText(t, err),
                )
              }
            }}
            disabled={!convoId}
            data-testid="dry-run-button"
          >
            {t('automation.dry_run_button')}
          </Button>
        </div>
        {dryError ? (
          <p className="text-xs text-destructive">{dryError}</p>
        ) : null}
        {dry ? (
          <div className="text-sm space-y-2">
            <p
              className={
                dry.matched
                  ? 'font-medium text-success'
                  : 'text-muted-foreground'
              }
              data-testid="dry-run-result"
            >
              {dry.matched
                ? t('automation.dry_run_matched')
                : t('automation.dry_run_not_matched')}
            </p>
            {dry.matched && dry.wouldExecute.length > 0 ? (
              <ul className="list-disc pl-5 text-xs">
                {dry.wouldExecute.map((a, i) => (
                  <li key={i}>
                    {t(`automation.kind_${a.kind}`)}: {a.value}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title={t('automation.delete')}
        body={t('automation.confirm_delete')}
        confirmLabel={t('automation.delete')}
        destructive
        onConfirm={() => void doDelete()}
        onCancel={() => setConfirmDelete(false)}
        testId="delete-rule-confirm"
      />
      </RecordFormBody>
    </RecordPage>
  )
}
