'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Workflow } from 'lucide-react'

import { RecordPage, RecordTitleBar } from '../../../components/records/chrome'
import { RecordFormBody } from '../../../components/records/form'
import { TableSkeleton } from '../../../components/records/table'
import { ApiError, api } from '../../../lib/api'
import { useStoredSession } from '../../../lib/session-store'
import { RuleForm } from '../_form'

export default function NewAutomationRulePage() {
  const t = useTranslations()
  const router = useRouter()
  const { session, ready } = useStoredSession()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (ready && !session) router.replace('/sign-in')
  }, [ready, session, router])

  if (!ready || !session) {
    return (
      <RecordPage>
        <TableSkeleton />
      </RecordPage>
    )
  }

  return (
    <RecordPage>
      <RecordTitleBar
        favorite={false}
        icon={Workflow}
        title={
          <>
            <Link href="/automation" className="text-muted-foreground hover:underline">
              {t('automation.title')}
            </Link>{' '}
            / {t('automation.new_title')}
          </>
        }
        favoriteLabel={t('automation.new_title')}
      />
      <RecordFormBody>
        {error ? (
          <p className="pb-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <RuleForm
          submitting={submitting}
          onSubmit={async (values) => {
            setSubmitting(true)
            setError(null)
            try {
              const rule = await api.createAutomationRule(
                session.session.token,
                session.account.id,
                values,
              )
              router.replace(`/automation/${rule.id}`)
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
        />
      </RecordFormBody>
    </RecordPage>
  )
}
