'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import type { FlowSummaryDTO } from '@cosmika/shared'
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
} from '@cosmika/ui'
import { CalendarDays, Hash, MoreHorizontal, Share2, Tag as TagIcon } from 'lucide-react'

import { api } from '../../lib/api'
import { apiErrorText } from '../../lib/api-error'
import { RecordPage, RecordTitleBar, ViewBar } from '../../components/records/chrome'
import { RecordChip } from '../../components/records/record-chip'
import { HeaderLabel, SelectBox, TableSkeleton, recordTableClass } from '../../components/records/table'
import { Tag } from '../../components/records/tag'
import { useStoredSession } from '../../lib/session-store'

import { ConfirmDialog } from '../../components/records/confirm-dialog'
import { useFlowText } from './_flow-text'
import { starterDefinition } from './flow-edit'

export default function FlowsPage() {
  const t = useTranslations()
  const locale = useLocale()
  const text = useFlowText()
  const { session } = useStoredSession()
  const [items, setItems] = React.useState<FlowSummaryDTO[] | null>(null)
  const [loadError, setLoadError] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  // Publishing from the list gives no canvas to point at, so we only say how
  // many problems there are and send the author to the editor to see them.
  const [checked, setChecked] = React.useState<{ name: string; count: number } | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [bulk, setBulk] = React.useState<'publish' | 'delete' | null>(null)
  const [name, setName] = React.useState('')
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [creating, setCreating] = React.useState(false)
  const [toPublish, setToPublish] = React.useState<FlowSummaryDTO | null>(null)
  const [toDelete, setToDelete] = React.useState<FlowSummaryDTO | null>(null)

  const reload = React.useCallback(async () => {
    if (!session) return
    setLoadError(false)
    try {
      setItems(await api.listFlows(session.session.token, session.account.id))
    } catch {
      setLoadError(true)
    }
  }, [session])

  React.useEffect(() => {
    void reload()
  }, [reload])

  async function onCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!session || !name.trim()) return
    setCreating(true)
    setError(null)
    try {
      await api.createFlow(session.session.token, session.account.id, {
        name: name.trim(),
        definition: starterDefinition(text),
      })
      setName('')
      setCreateOpen(false)
      await reload()
    } catch (err) {
      setError(apiErrorText(t, err))
    } finally {
      setCreating(false)
    }
  }

  async function onPublishConfirmed(f: FlowSummaryDTO) {
    if (!session) return
    setToPublish(null)
    setBusyId(f.id)
    setError(null)
    setChecked(null)
    try {
      const r = await api.publishFlow(session.session.token, session.account.id, f.id)
      if (r.checks.length > 0) setChecked({ name: f.name, count: r.checks.length })
      await reload()
    } catch (err) {
      setError(apiErrorText(t, err))
    } finally {
      setBusyId(null)
    }
  }

  async function onDeleteConfirmed(f: FlowSummaryDTO) {
    if (!session) return
    setToDelete(null)
    setBusyId(f.id)
    setError(null)
    try {
      await api.deleteFlow(session.session.token, session.account.id, f.id)
      await reload()
    } catch (err) {
      setError(apiErrorText(t, err))
    } finally {
      setBusyId(null)
    }
  }

  if (!session) return null

  const statusLabel = (s: string) => t(`flows.status_${s.toLowerCase()}` as never)
  const chosen = items?.filter((f) => selected.has(f.id)) ?? []

  return (
    <RecordPage>
      <React.Suspense fallback={null}>
        <CreateFromQuery onOpen={setCreateOpen} />
      </React.Suspense>
      <RecordTitleBar icon={Share2} title={t('flows.title')}>
        <Button
          size="xs"
          variant="primary"
          onClick={() => setCreateOpen(true)}
          data-testid="flow-create-open"
        >
          {t('recordUi.new_flow')}
        </Button>
      </RecordTitleBar>
      <ViewBar
        left={
          <span>
            {t('recordUi.all')}{' '}
            <span className="tabular-nums text-muted-foreground">· {items?.length ?? ''}</span>
          </span>
        }
      >
        {selected.size > 0 && (
          <>
            <Button
              size="xs"
              variant="ghost"
              disabled={!!busyId}
              onClick={() => setBulk('publish')}
              data-testid="flow-bulk-publish"
            >
              {t('flows.publish')} · {selected.size}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={!!busyId}
              onClick={() => setBulk('delete')}
              data-testid="flow-bulk-delete"
            >
              {t('common.delete')} · {selected.size}
            </Button>
          </>
        )}
      </ViewBar>
      {error ? (
        <p
          className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive"
          role="alert"
          data-testid="flows-error"
        >
          {error}
        </p>
      ) : null}
      {checked ? (
        <p className="rounded-md bg-warning/10 px-3 py-2 text-xs" role="status" data-testid="flows-checks">
          {t('flows.checks_list_notice', { name: checked.name, count: checked.count })}
        </p>
      ) : null}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>{t('recordUi.new_flow')}</DialogTitle>
          <form
            onSubmit={onCreate}
            className="flex flex-wrap items-center gap-2"
            data-testid="flow-create-form"
          >
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label={t('flows.name_label')}
              placeholder={t('flows.name_placeholder')}
              className="min-w-0 flex-1 basis-56"
              data-testid="flow-name"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!name.trim() || creating}
              data-testid="flow-create"
            >
              {creating ? t('flows.creating') : t('flows.create')}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <div className="min-h-0 flex-1 overflow-auto">
        {loadError ? (
          <div className="space-y-2 p-3" role="alert" data-testid="flows-load-error">
            <p className="text-sm text-destructive">{t('flows.load_error')}</p>
            <Button size="sm" variant="outline" onClick={() => void reload()}>
              {t('flows.retry')}
            </Button>
          </div>
        ) : items === null ? (
          <TableSkeleton />
        ) : items.length === 0 ? (
          <div
            className="m-3 space-y-1 rounded-lg border border-dashed border-border p-6"
            data-testid="flows-empty"
          >
            <p className="text-sm font-medium">{t('flows.empty_title')}</p>
            <p className="text-sm text-muted-foreground">{t('flows.empty_body')}</p>
            <Button size="xs" variant="outline" onClick={() => setCreateOpen(true)}>
              {t('recordUi.new_flow')}
            </Button>
          </div>
        ) : (
          <table className={recordTableClass} data-testid="flow-list">
            <thead className="sticky top-0 z-20 bg-background">
              <tr>
                <th className="sticky left-0 z-10 w-8 bg-background">
                  <SelectBox
                    aria-label={t('recordUi.select_all')}
                    checked={items.every((f) => selected.has(f.id))}
                    onCheckedChange={(v) => setSelected(new Set(v ? items.map((f) => f.id) : []))}
                  />
                </th>
                {[
                  [Share2, t('recordUi.name')],
                  [TagIcon, t('recordUi.status')],
                  [Hash, t('recordUi.steps')],
                  [CalendarDays, t('recordUi.updated_flow')],
                ].map(([Icon, label], i) => (
                  <th key={i} className={i === 0 ? 'sticky left-8 z-10 bg-background' : ''}>
                    <HeaderLabel icon={Icon as typeof Share2}>{label as string}</HeaderLabel>
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((f) => (
                <tr key={f.id} className={`group ${selected.has(f.id) ? 'bg-primary/[0.04]' : ''}`}>
                  <td className="sticky left-0 z-10 bg-background">
                    <SelectBox
                      aria-label={t('recordUi.select', { name: f.name })}
                      checked={selected.has(f.id)}
                      onCheckedChange={(v) =>
                        setSelected((prev) => {
                          const next = new Set(prev)
                          if (v) next.add(f.id)
                          else next.delete(f.id)
                          return next
                        })
                      }
                    />
                  </td>
                  <td className="sticky left-8 z-10 bg-background">
                    <Link
                      href={{ pathname: `/flows/${f.id}` }}
                      data-testid={`flow-link-${f.id}`}
                      className="inline-flex items-center gap-1 hover:bg-foreground/[0.04] max-md:after:absolute max-md:after:inset-0"
                    >
                      <Share2 className="size-3.5 text-muted-foreground" />
                      <RecordChip name={f.name} />
                    </Link>
                  </td>
                  <td>
                    <Tag color={f.status === 'PUBLISHED' ? 'green' : 'gray'}>
                      {statusLabel(f.status)}
                    </Tag>
                    {/* A draft over a version that is live: say so. The tag
                        alone already tells "draft" and "published" apart. */}
                    {f.status !== 'PUBLISHED' && f.hasPublished ? (
                      <span className="ml-2 text-xs text-muted-foreground">{t('flows.live_version')}</span>
                    ) : null}
                  </td>
                  <td className="tabular-nums" data-testid={`flow-steps-${f.id}`}>
                    {f.stepCount}
                  </td>
                  <td className="tabular-nums">
                    {new Date(f.updatedAt).toLocaleDateString(locale)}
                  </td>
                  <td>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="xs"
                          aria-label={t('recordUi.options')}
                          data-testid={`flow-options-${f.id}`}
                          className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {f.status === 'PUBLISHED' ? null : (
                          <DropdownMenuItem
                            onSelect={() => setToPublish(f)}
                            disabled={busyId === f.id}
                            data-testid={`flow-publish-${f.id}`}
                          >
                            {t('flows.publish')}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onSelect={() => setToDelete(f)}
                          disabled={busyId === f.id}
                          data-testid={`flow-delete-${f.id}`}
                        >
                          {t('common.delete')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={bulk !== null}
        title={bulk === 'delete' ? t('flows.bulk_delete_title') : t('flows.bulk_publish_title')}
        body={t(bulk === 'delete' ? 'flows.bulk_delete_body' : 'flows.bulk_publish_body', {
          names: chosen.map((f) => f.name).join(', '),
        })}
        confirmLabel={bulk === 'delete' ? t('common.delete') : t('flows.publish')}
        destructive={bulk === 'delete'}
        onCancel={() => setBulk(null)}
        onConfirm={async () => {
          const action = bulk
          setBulk(null)
          for (const f of chosen) {
            if (action === 'delete') await onDeleteConfirmed(f)
            else await onPublishConfirmed(f)
          }
          setSelected(new Set())
        }}
        testId="flow-bulk-confirm"
      />
      <ConfirmDialog
        open={toPublish !== null}
        title={t('flows.publish_title')}
        body={
          toPublish
            ? t(toPublish.hasPublished ? 'flows.publish_body_replace' : 'flows.publish_body_first', {
                name: toPublish.name,
              })
            : ''
        }
        confirmLabel={t('flows.publish')}
        onConfirm={() => toPublish && void onPublishConfirmed(toPublish)}
        onCancel={() => setToPublish(null)}
        testId="flow-publish-confirm"
      />
      <ConfirmDialog
        open={toDelete !== null}
        title={t('flows.delete_title')}
        body={toDelete ? t('flows.delete_body', { name: toDelete.name }) : ''}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => toDelete && void onDeleteConfirmed(toDelete)}
        onCancel={() => setToDelete(null)}
        testId="flow-delete-confirm"
      />
    </RecordPage>
  )
}

/** Opens the create dialog for `/flows?new=1` (the ⌘K command) and drops the query. */
function CreateFromQuery({ onOpen }: { onOpen: (open: boolean) => void }) {
  const params = useSearchParams()
  const requested = params?.get('new') === '1'
  React.useEffect(() => {
    if (!requested) return
    onOpen(true)
    const url = new URL(window.location.href)
    url.searchParams.delete('new')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [requested, onOpen])
  return null
}
