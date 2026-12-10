'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  Avatar,
  AvatarFallback,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  cn,
  initialsOf,
} from '@cosmika/ui'
import {
  Bookmark,
  Bot,
  CheckSquare,
  ChevronDown,
  Clock,
  Hash,
  MessageSquare,
  Plus,
  Radio,
  Save,
  Search,
  SlidersHorizontal,
  Square,
  Tag as TagIcon,
  Trash2,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react'
import type {
  AccountMemberDTO,
  BulkConversationActionInput,
  ConversationSort,
  ConversationStatus,
  ConversationSummaryDTO,
  InboxDTO,
  LabelDTO,
  Priority,
  SavedViewDTO,
  SavedViewFilters,
  TeamDTO,
} from '@cosmika/shared'

import { ApiError, api } from '../../lib/api'
import { apiErrorText } from '../../lib/api-error'
import { useDateTime, type DateTimeTools } from '../../lib/format-datetime'
import { useStoredSession } from '../../lib/session-store'
import { useRealtime } from '../../lib/use-realtime'
import { stripWhatsAppFormatting } from '../../lib/whatsapp-format'
import { RecordTitleBar, ViewBar, ViewBarButton } from '../../components/records/chrome'
import { RecordChip } from '../../components/records/record-chip'
import { FilterChip, FilterStrip, HeaderLabel, TableSkeleton, recordTableClass } from '../../components/records/table'
import { Tag } from '../../components/records/tag'

import { ScopeSwitcher, type ListScope } from './_list-scope'
import { StatusTag } from './_status-tag'

type StatusFilter = 'ALL' | ConversationStatus
const STATUS_TABS: StatusFilter[] = ['ALL', 'OPEN', 'PENDING', 'RESOLVED']

/**
 * The leftmost pane of /conversations. Lives in the route layout so it
 * persists while the user navigates between threads.
 */
// Radix Select reserves the empty string, so "no filter" travels as a sentinel.
const ANY = '__any__'

export type ListMode = 'box' | 'table'

export function ConversationListPane({
  mode = 'box',
  onModeChange,
}: {
  mode?: ListMode
  onModeChange?: (mode: ListMode) => void
}) {
  const t = useTranslations()
  const fmt = useDateTime()
  const router = useRouter()
  const pathname = usePathname() ?? ''
  const sp = useSearchParams()
  const { session, ready } = useStoredSession()

  const [items, setItems] = React.useState<ConversationSummaryDTO[] | null>(null)
  const [inboxes, setInboxes] = React.useState<InboxDTO[]>([])
  const [labels, setLabels] = React.useState<LabelDTO[]>([])
  const [teams, setTeams] = React.useState<TeamDTO[]>([])
  const [cursor, setCursor] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [status, setStatus] = React.useState<StatusFilter>('ALL')
  const [controlMode, setControlMode] = React.useState<'ALL' | 'BOT' | 'HUMAN'>('ALL')
  const [inboxId, setInboxId] = React.useState<string>('')
  const [teamId, setTeamId] = React.useState<string>('')
  const [labelId, setLabelId] = React.useState<string>('')
  const [country, setCountry] = React.useState<string>('')
  const [createdAfter, setCreatedAfter] = React.useState<string>('')
  const [createdBefore, setCreatedBefore] = React.useState<string>('')
  const [lastActivityAfter, setLastActivityAfter] = React.useState<string>('')
  const [lastActivityBefore, setLastActivityBefore] = React.useState<string>('')
  const [sort, setSort] = React.useState<ConversationSort>('ACTIVITY_DESC')
  const [advancedOpen, setAdvancedOpen] = React.useState(false)
  const advancedRef = React.useRef<HTMLDivElement>(null)
  const advancedToggleRef = React.useRef<HTMLButtonElement>(null)
  // The filters panel behaves as a popover: Escape and a click outside close
  // it, and so does opening another page. A choice list a filter opened
  // (Radix renders it in a portal) counts as inside.
  React.useEffect(() => {
    if (!advancedOpen) return
    const inside = (el: EventTarget | null) =>
      el instanceof Element &&
      (advancedRef.current?.contains(el) ||
        advancedToggleRef.current?.contains(el) ||
        el.closest('[data-radix-popper-content-wrapper],[role="listbox"]'))
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (document.querySelector('[role="listbox"]')) return
      setAdvancedOpen(false)
      advancedToggleRef.current?.focus()
    }
    function onPointer(e: PointerEvent) {
      if (!inside(e.target)) setAdvancedOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [advancedOpen])
  // Opening a conversation (or any other page) closes the panel.
  React.useEffect(() => {
    setAdvancedOpen(false)
  }, [pathname])
  const [q, setQ] = React.useState('')
  const [appliedQ, setAppliedQ] = React.useState('')
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = React.useState(false)
  const [savedViews, setSavedViews] = React.useState<SavedViewDTO[]>([])
  const [activeViewId, setActiveViewId] = React.useState<string | null>(null)
  const [scope, setScope] = React.useState<ListScope>('ALL')
  const [members, setMembers] = React.useState<AccountMemberDTO[]>([])

  // selected conversation id from URL
  const selectedId = React.useMemo(() => {
    const m = pathname.match(/^\/conversations\/([^/]+)/)
    return m ? m[1] : null
  }, [pathname])

  React.useEffect(() => {
    if (!session) return
    api
      .listInboxes(session.session.token, session.account.id)
      .then(setInboxes)
      .catch(() => setInboxes([]))
    api
      .listLabels(session.session.token, session.account.id)
      .then(setLabels)
      .catch(() => setLabels([]))
    api
      .listTeams(session.session.token, session.account.id)
      .then(setTeams)
      .catch(() => setTeams([]))
    api
      .listSavedViews(session.session.token, session.account.id)
      .then(setSavedViews)
      .catch(() => setSavedViews([]))
    api
      .listAccountMembers(session.session.token, session.account.id)
      .then((m) => setMembers(m.filter((x) => x.isActive)))
      .catch(() => setMembers([]))
  }, [session])

  const load = React.useCallback(
    async (reset: boolean) => {
      if (!session) return
      setLoading(true)
      setError(null)
      try {
        const page = await api.listConversations(
          session.session.token,
          session.account.id,
          {
            status: status === 'ALL' ? undefined : status,
            controlMode: controlMode === 'ALL' ? undefined : controlMode,
            inboxId: inboxId || undefined,
            // "Unassigned" has no server filter: it is applied to what loaded.
            assigneeId: scope === 'MINE' ? session.user?.id : undefined,
            teamId: teamId || undefined,
            labelId: labelId || undefined,
            country: country || undefined,
            createdAfter: createdAfter ? new Date(createdAfter) : undefined,
            createdBefore: createdBefore ? new Date(createdBefore) : undefined,
            lastActivityAfter: lastActivityAfter ? new Date(lastActivityAfter) : undefined,
            lastActivityBefore: lastActivityBefore
              ? new Date(lastActivityBefore)
              : undefined,
            sort: sort === 'ACTIVITY_DESC' ? undefined : sort,
            q: appliedQ || undefined,
            cursor: reset ? undefined : cursor ?? undefined,
            limit: 30,
          },
        )
        setCursor(page.nextCursor)
        setItems((prev) => (reset || !prev ? page.data : [...prev, ...page.data]))
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setError(t('conversations.forbidden'))
        } else {
          setError(t('auth.generic_error'))
        }
      } finally {
        setLoading(false)
      }
    },
    [
      session,
      status,
      controlMode,
      scope,
      inboxId,
      teamId,
      labelId,
      country,
      createdAfter,
      createdBefore,
      lastActivityAfter,
      lastActivityBefore,
      sort,
      appliedQ,
      cursor,
      t,
    ],
  )

  React.useEffect(() => {
    setCursor(null)
    void load(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    status,
    controlMode,
    scope,
    inboxId,
    teamId,
    labelId,
    country,
    createdAfter,
    createdBefore,
    lastActivityAfter,
    lastActivityBefore,
    sort,
    appliedQ,
    session?.account.id,
  ])

  // If the user changes any filter manually, unselect the active view so the
  // UI doesn't lie about what's displayed.
  const activeView = savedViews.find((v) => v.id === activeViewId)
  React.useEffect(() => {
    if (!activeView) return
    const cur = {
      status: status === 'ALL' ? undefined : status,
      inboxId: inboxId || undefined,
      labelId: labelId || undefined,
      q: appliedQ || undefined,
    }
    const f = activeView.filters as SavedViewFilters
    const same =
      cur.status === f.status &&
      cur.inboxId === f.inboxId &&
      cur.labelId === f.labelId &&
      cur.q === f.q
    if (!same) setActiveViewId(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, inboxId, labelId, appliedQ])

  // Live updates: any event that changes what this list shows (a new
  // message preview, a new conversation, a status flip) refetches it.
  // Throttled so a burst — a broadcast, a busy inbox — costs one reload,
  // not one per event.
  const refreshQueued = React.useRef(false)
  useRealtime(session?.session.token ?? null, (event) => {
    if (
      event.type !== 'MessageCreated' &&
      event.type !== 'ConversationCreated' &&
      event.type !== 'ConversationStatusChanged' &&
      event.type !== 'SlaBreached'
    ) {
      return
    }
    if (refreshQueued.current) return
    refreshQueued.current = true
    setTimeout(() => {
      refreshQueued.current = false
      void load(true)
    }, 800)
  })

  // Listen for an external refresh signal (after sending a message, etc.)
  React.useEffect(() => {
    function handler() {
      void load(true)
    }
    window.addEventListener('cosmika:refresh-conversations', handler)
    return () =>
      window.removeEventListener('cosmika:refresh-conversations', handler)
  }, [load])

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function clearSelection() {
    setSelectedIds(new Set())
  }
  function selectAllVisible() {
    if (!items) return
    setSelectedIds(new Set(items.map((c) => c.id)))
  }

  function currentFilters(): SavedViewFilters {
    return {
      ...(status !== 'ALL' ? { status } : {}),
      ...(inboxId ? { inboxId } : {}),
      ...(labelId ? { labelId } : {}),
      ...(appliedQ ? { q: appliedQ } : {}),
    }
  }

  function applyView(v: SavedViewDTO) {
    setActiveViewId(v.id)
    // This pane lists entity=CONVERSATIONS views only, so the payload is the
    // conversations shape; the DTO widened to unknown when contact views
    // gained their own payload.
    const f = v.filters as SavedViewFilters
    setStatus((f.status as StatusFilter) ?? 'ALL')
    setInboxId(f.inboxId ?? '')
    setLabelId(f.labelId ?? '')
    setQ(f.q ?? '')
    setAppliedQ(f.q ?? '')
    // A view defines a clean filter state — clear advanced filters it doesn't carry.
    setTeamId('')
    setCountry('')
    setCreatedAfter('')
    setCreatedBefore('')
    setLastActivityAfter('')
    setLastActivityBefore('')
  }

  // Advanced filters that live behind the "Advanced" disclosure. Used for the
  // count badge and the clear-all affordance.
  const advancedFilterCount =
    (inboxId ? 1 : 0) +
    (teamId ? 1 : 0) +
    (labelId ? 1 : 0) +
    (country ? 1 : 0) +
    (createdAfter ? 1 : 0) +
    (createdBefore ? 1 : 0) +
    (lastActivityAfter ? 1 : 0) +
    (lastActivityBefore ? 1 : 0)

  /** Who answers a conversation, written for a row; null when nobody does. */
  function assigneeLabel(assigneeId: string | null): string | null {
    if (!assigneeId) return null
    if (assigneeId === session?.user?.id) return t('conversations.you')
    const m = members.find((x) => x.user.id === assigneeId)
    return m ? (m.user.fullName ?? m.user.email.split('@')[0] ?? m.user.email) : null
  }

  function clearAdvancedFilters() {
    setInboxId('')
    setTeamId('')
    setLabelId('')
    setCountry('')
    setCreatedAfter('')
    setCreatedBefore('')
    setLastActivityAfter('')
    setLastActivityBefore('')
  }

  async function onSaveCurrentAsView() {
    if (!session) return
    const name = window.prompt(t('conversations.save_view_name_prompt'))
    if (!name?.trim()) return
    try {
      const v = await api.createSavedView(
        session.session.token,
        session.account.id,
        {
          name: name.trim(),
          filters: currentFilters(),
        },
      )
      setSavedViews((prev) => [...prev, v])
      setActiveViewId(v.id)
    } catch (err) {
      setError(apiErrorText(t, err))
    }
  }

  async function onDeleteView(viewId: string) {
    if (!session) return
    if (!window.confirm(t('conversations.view_delete_confirm'))) return
    try {
      await api.deleteSavedView(session.session.token, session.account.id, viewId)
      setSavedViews((prev) => prev.filter((v) => v.id !== viewId))
      if (activeViewId === viewId) setActiveViewId(null)
    } catch {
      /* silent */
    }
  }

  async function runBulk(action: BulkConversationActionInput) {
    if (!session || selectedIds.size === 0) return
    setBulkBusy(true)
    try {
      await api.bulkConversations(session.session.token, session.account.id, {
        ids: Array.from(selectedIds),
        action,
      })
      clearSelection()
      await load(true)
    } catch (err) {
      setError(apiErrorText(t, err))
    } finally {
      setBulkBusy(false)
    }
  }

  if (!ready || !session) {
    return (
      <div className="flex h-full w-full shrink-0 border-r border-border md:w-[340px]" />
    )
  }

  // "Unassigned" is applied here: the list endpoint filters on a user id only.
  const visible = items && scope === 'NONE' ? items.filter((c) => !c.assigneeId) : items
  const narrowed =
    appliedQ !== '' ||
    status !== 'ALL' ||
    scope !== 'ALL' ||
    controlMode !== 'ALL' ||
    advancedFilterCount > 0
  const selectField =
    'h-8 w-full px-2 text-xs max-sm:h-10 max-lg:text-base'

  return (
    <div
      className={cn(
        'relative flex h-full w-full min-w-0 flex-col border-r border-border bg-surface',
        mode === 'box' && 'shrink-0 md:w-[340px]',
      )}
    >
      {/* Indeterminate loading bar: shows during refetch without blanking content */}
      {loading ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden"
        >
          <div className="h-full w-1/3 origin-left animate-[loading-bar_1.1s_ease-in-out_infinite] bg-primary" />
        </div>
      ) : null}
      {/* Header: switches to the bulk-action bar when items are selected */}
      {selectedIds.size > 0 ? (
        <BulkActionBar
          count={selectedIds.size}
          busy={bulkBusy}
          labels={labels}
          onCancel={clearSelection}
          onAction={runBulk}
          t={t}
        />
      ) : (
        <RecordTitleBar icon={MessageSquare} title={t('conversations.title')} favoriteHref="/conversations">
          <div className="flex items-center gap-1">
            {mode === 'box' ? (
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t('conversations.select_all')}
                title={t('conversations.select_all')}
                onClick={selectAllVisible}
                data-testid="select-all"
              >
                <CheckSquare />
              </Button>
            ) : null}
            <Button
              size="xs"
              variant="primary"
              className="gap-1 max-sm:h-10"
              aria-label={t('conversations.new_conversation')}
              onClick={() => router.push('/conversations/new')}
              data-testid="create-conversation"
            >
              <Plus /> {t('recordUi.new')}
            </Button>
          </div>
        </RecordTitleBar>
      )}

      <ViewBar
        scrollOnPhone
        left={
          <ScopeSwitcher
            value={scope}
            count={visible?.length}
            onChange={(next) => setScope(next)}
          />
        }
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <ViewBarButton data-testid="status-filter" active={status !== 'ALL'}>
              {status === 'ALL'
                ? t('recordUi.status')
                : t(`conversations.status_${status.toLowerCase()}` as never)}
              <ChevronDown />
            </ViewBarButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {STATUS_TABS.map((s) => (
              <DropdownMenuItem
                key={s}
                data-testid={`status-tab-${s}`}
                onSelect={() => setStatus(s)}
              >
                {t(`conversations.status_${s.toLowerCase()}` as never)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <ViewBarButton
          ref={advancedToggleRef}
          aria-label={t('conversations.advanced_filters')}
          aria-expanded={advancedOpen}
          aria-controls="conversation-filters"
          active={advancedFilterCount > 0 || controlMode !== 'ALL' || advancedOpen}
          data-testid="advanced-filters-toggle"
          onClick={() => setAdvancedOpen((o) => !o)}
        >
          <SlidersHorizontal />
          {advancedFilterCount > 0 ? (
            <span className="tabular-nums">{advancedFilterCount}</span>
          ) : null}
        </ViewBarButton>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <ViewBarButton data-testid="conversation-mode">
              {t(`recordUi.${mode}`)}
              <ChevronDown />
            </ViewBarButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {(['box', 'table'] as const).map((v) => (
              <DropdownMenuItem
                key={v}
                onSelect={() => {
                  onModeChange?.(v)
                  if (selectedId) router.push('/conversations')
                }}
                data-testid={`conversation-mode-${v}`}
              >
                {t(`recordUi.${v}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </ViewBar>

      <form
        className="flex h-8 shrink-0 items-center gap-2 border-b border-border px-3 focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring max-sm:h-10"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          setAppliedQ(q.trim())
        }}
      >
        <Search className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          className="h-6 min-w-0 flex-1 bg-transparent type-record outline-none max-sm:h-8 max-sm:text-base"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={t('conversations.search_placeholder')}
          placeholder={t('conversations.search_placeholder')}
          data-testid="conversation-search"
        />
      </form>

      {status !== 'ALL' || appliedQ || advancedFilterCount > 0 || controlMode !== 'ALL' ? (
        <FilterStrip
          onClear={() => {
            clearAdvancedFilters()
            setStatus('ALL')
            setAppliedQ('')
            setQ('')
            setControlMode('ALL')
          }}
        >
          {status !== 'ALL' ? (
            <FilterChip onRemove={() => setStatus('ALL')}>
              {t(`conversations.status_${status.toLowerCase()}` as never)}
            </FilterChip>
          ) : null}
          {appliedQ ? (
            <FilterChip
              onRemove={() => {
                setQ('')
                setAppliedQ('')
              }}
            >
              {appliedQ}
            </FilterChip>
          ) : null}
          {controlMode !== 'ALL' ? (
            <FilterChip onRemove={() => setControlMode('ALL')}>
              {controlMode === 'BOT'
                ? t('conversations.control_bot')
                : t('conversations.control_human')}
            </FilterChip>
          ) : null}
          {advancedFilterCount > 0 ? (
            <FilterChip onRemove={clearAdvancedFilters}>
              {t('conversations.advanced_filters')} · {advancedFilterCount}
            </FilterChip>
          ) : null}
        </FilterStrip>
      ) : null}

      <div className="relative shrink-0">
        {advancedOpen ? (
          <div
            ref={advancedRef}
            id="conversation-filters"
            role="group"
            aria-label={t('conversations.advanced_filters')}
            className="absolute right-0 top-0 z-30 max-h-[60dvh] w-80 max-w-full space-y-2 overflow-y-auto rounded-md border border-input bg-background p-3 shadow-md"
            data-testid="more-filters"
          >
            {/* Bot/Human control filter: Nebula's "Controle do Bot / Controle
                Humano". Orthogonal to the status filter. */}
            <FilterField label={t('conversations.control_label')}>
              <div className="flex flex-wrap gap-1">
                {(['ALL', 'BOT', 'HUMAN'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setControlMode(c)}
                    aria-pressed={controlMode === c}
                    data-testid={`control-tab-${c}`}
                    className={cn(
                      'inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs transition-colors max-sm:h-10',
                      controlMode === c
                        ? 'bg-primary-subtle text-primary'
                        : 'text-muted-foreground hover:bg-muted',
                    )}
                  >
                    {c === 'BOT' ? (
                      <Bot className="h-3 w-3" />
                    ) : c === 'HUMAN' ? (
                      <UserCheck className="h-3 w-3" />
                    ) : null}
                    {c === 'ALL'
                      ? t('conversations.control_all')
                      : c === 'BOT'
                        ? t('conversations.control_bot')
                        : t('conversations.control_human')}
                  </button>
                ))}
              </div>
            </FilterField>

            <FilterField label={t('conversations.sort_label')}>
              <Select value={sort} onValueChange={(v) => setSort(v as ConversationSort)}>
                <SelectTrigger
                  aria-label={t('conversations.sort_label')}
                  data-testid="sort-select"
                  className={selectField}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVITY_DESC" className="text-xs">
                    {t('conversations.sort_activity_desc')}
                  </SelectItem>
                  <SelectItem value="ACTIVITY_ASC" className="text-xs">
                    {t('conversations.sort_activity_asc')}
                  </SelectItem>
                  <SelectItem value="CREATED_DESC" className="text-xs">
                    {t('conversations.sort_created_desc')}
                  </SelectItem>
                  <SelectItem value="CREATED_ASC" className="text-xs">
                    {t('conversations.sort_created_asc')}
                  </SelectItem>
                  <SelectItem value="PRIORITY_DESC" className="text-xs">
                    {t('conversations.sort_priority_desc')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </FilterField>

            {inboxes.length > 1 ? (
              <FilterField label={t('conversations.inbox')}>
                <Select
                  value={inboxId === '' ? ANY : inboxId}
                  onValueChange={(v) => setInboxId(v === ANY ? '' : v)}
                >
                  <SelectTrigger
                    aria-label={t('conversations.inbox_filter')}
                    data-testid="inbox-filter"
                    className={selectField}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY} className="text-xs">
                      {t('conversations.inbox_filter')}
                    </SelectItem>
                    {inboxes.map((ib) => (
                      <SelectItem key={ib.id} value={ib.id} className="text-xs">
                        {ib.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FilterField>
            ) : null}
            {teams.length > 0 ? (
              <FilterField label={t('conversations.team_filter')}>
                <Select
                  value={teamId === '' ? ANY : teamId}
                  onValueChange={(v) => setTeamId(v === ANY ? '' : v)}
                >
                  <SelectTrigger
                    aria-label={t('conversations.team_filter')}
                    data-testid="team-filter"
                    className={selectField}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY} className="text-xs">
                      {t('conversations.team_filter')}
                    </SelectItem>
                    {teams.map((tm) => (
                      <SelectItem key={tm.id} value={tm.id} className="text-xs">
                        {tm.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FilterField>
            ) : null}
            {labels.length > 0 ? (
              <FilterField label={t('conversations.sidebar_labels')}>
                <Select
                  value={labelId === '' ? ANY : labelId}
                  onValueChange={(v) => setLabelId(v === ANY ? '' : v)}
                >
                  <SelectTrigger
                    aria-label={t('conversations.label_filter')}
                    data-testid="label-filter"
                    className={selectField}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY} className="text-xs">
                      {t('conversations.label_filter')}
                    </SelectItem>
                    {labels.map((l) => (
                      <SelectItem key={l.id} value={l.id} className="text-xs">
                        {l.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FilterField>
            ) : null}
            <FilterField label={t('conversations.country_filter')}>
              <Input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value.toUpperCase().slice(0, 2))}
                aria-label={t('conversations.country_filter')}
                data-testid="country-filter"
                className={cn(selectField, 'uppercase')}
              />
            </FilterField>
            <div className="grid grid-cols-2 gap-1.5">
              <FilterField label={t('conversations.created_after')}>
                <Input
                  type="date"
                  value={createdAfter}
                  onChange={(e) => setCreatedAfter(e.target.value)}
                  aria-label={t('conversations.created_after')}
                  data-testid="created-after"
                  className={selectField}
                />
              </FilterField>
              <FilterField label={t('conversations.created_before')}>
                <Input
                  type="date"
                  value={createdBefore}
                  onChange={(e) => setCreatedBefore(e.target.value)}
                  aria-label={t('conversations.created_before')}
                  data-testid="created-before"
                  className={selectField}
                />
              </FilterField>
              <FilterField label={t('conversations.activity_after')}>
                <Input
                  type="date"
                  value={lastActivityAfter}
                  onChange={(e) => setLastActivityAfter(e.target.value)}
                  aria-label={t('conversations.activity_after')}
                  data-testid="activity-after"
                  className={selectField}
                />
              </FilterField>
              <FilterField label={t('conversations.activity_before')}>
                <Input
                  type="date"
                  value={lastActivityBefore}
                  onChange={(e) => setLastActivityBefore(e.target.value)}
                  aria-label={t('conversations.activity_before')}
                  data-testid="activity-before"
                  className={selectField}
                />
              </FilterField>
            </div>
            {advancedFilterCount > 0 ? (
              <button
                type="button"
                onClick={clearAdvancedFilters}
                data-testid="clear-filters"
                className="inline-flex h-7 items-center gap-1 text-xs text-muted-foreground hover:text-foreground max-sm:h-10"
              >
                <X className="h-3 w-3" /> {t('conversations.clear_filters')}
              </button>
            ) : null}

            {/* Saved views: always here, so "save current" is findable even
                with none saved yet. */}
            <div className="space-y-1.5 border-t border-border pt-2">
              <p className="text-xs font-medium text-muted-foreground">
                {t('conversations.saved_views')}
              </p>
              <div className="flex flex-wrap items-center gap-1">
                {savedViews.map((v) => (
                  <div
                    key={v.id}
                    className={cn(
                      'group inline-flex items-center rounded-md text-xs transition-colors',
                      activeViewId === v.id
                        ? 'bg-primary-subtle text-primary'
                        : 'border border-border text-muted-foreground hover:bg-muted',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => applyView(v)}
                      className="flex h-7 items-center gap-1 px-2 max-sm:h-10"
                      data-testid={`view-${v.id}`}
                    >
                      <Bookmark className="h-3 w-3" />
                      <span className="truncate">{v.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void onDeleteView(v.id)
                      }}
                      className="inline-flex size-7 items-center justify-center rounded-md hover:bg-muted max-sm:size-10"
                      aria-label={t('conversations.view_delete')}
                      data-testid={`view-delete-${v.id}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={onSaveCurrentAsView}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-border px-2 text-xs text-muted-foreground hover:bg-muted max-sm:h-10"
                  data-testid="save-view"
                >
                  <Save className="h-3 w-3" /> {t('conversations.save_view')}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* List */}
      <div className="min-h-0 flex-1 overflow-auto">
        {error ? (
          <div className="flex flex-col items-start gap-2 p-4">
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void load(true)}
              data-testid="list-retry"
            >
              {t('conversations.list_retry')}
            </Button>
          </div>
        ) : null}
        {visible === null ? (
          error ? null : mode === 'table' ? (
            <TableSkeleton />
          ) : (
            <ul className="divide-y divide-border">
              {Array.from({ length: 6 }).map((_, i) => (
                <li key={i} className="px-3 py-2">
                  <div className="flex gap-2">
                    <Skeleton className="size-8 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-2/3" />
                      <Skeleton className="h-3 w-3/4" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : visible.length === 0 ? (
          <div className="space-y-2 p-4 type-record" data-testid="list-empty">
            <h2 className="font-medium">
              {narrowed ? t('conversations.no_results') : t('conversations.empty')}
            </h2>
            <p className="text-muted-foreground">{t('conversations.subtitle')}</p>
            {narrowed ? (
              <Button
                size="xs"
                variant="outline"
                className="max-sm:h-10"
                onClick={() => {
                  clearAdvancedFilters()
                  setScope('ALL')
                  setStatus('ALL')
                  setControlMode('ALL')
                  setAppliedQ('')
                  setQ('')
                }}
              >
                {t('recordUi.clear')}
              </Button>
            ) : null}
          </div>
        ) : mode === 'table' ? (
          <table
            className={cn(recordTableClass, 'table-fixed min-w-conversation-table')}
            aria-label={t('conversations.table_label')}
            data-testid="conversation-table"
          >
            <colgroup>
              {['3rem', '17%', undefined, '8rem', '14%', '12%', '12%', '9rem'].map((width, i) => (
                <col key={i} style={{ width }} />
              ))}
            </colgroup>
            <thead className="sticky top-0 z-20 bg-background">
              <tr>
                {(
                  [
                    [Hash, '#'],
                    [UserRound, t('recordUi.contact')],
                    [MessageSquare, t('recordUi.subject')],
                    [TagIcon, t('recordUi.status')],
                    [UserRound, t('conversations.sidebar_assignee')],
                    [Radio, t('conversations.inbox')],
                    [TagIcon, t('conversations.sidebar_labels')],
                    [Clock, t('recordUi.updated')],
                  ] as const
                ).map(([Icon, label], i) => (
                  <th
                    key={i}
                    scope="col"
                    className={
                      i === 0
                        ? 'sticky left-0 z-10 min-w-12 bg-background'
                        : i === 1
                          ? 'sticky left-12 z-10 min-w-48 bg-background'
                          : ''
                    }
                  >
                    <HeaderLabel icon={Icon}>{label}</HeaderLabel>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => {
                const name = c.contact?.name || c.contact?.email || c.contact?.phoneNumber || ''
                const assignee = assigneeLabel(c.assigneeId)
                const inbox = inboxes.find((v) => v.id === c.inboxId)?.name ?? c.inbox?.name
                const open = () => router.push(`/conversations/${c.id}`)
                return (
                  <tr
                    key={c.id}
                    tabIndex={0}
                    className="cursor-pointer hover:bg-foreground/[0.02] focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary"
                    onClick={open}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') open()
                    }}
                    data-testid={`conv-${c.id}`}
                  >
                    <td className="sticky left-0 z-10 min-w-12 bg-background tabular-nums">
                      {c.displayId}
                    </td>
                    <td className="sticky left-12 z-10 bg-background">
                      {name ? <RecordChip name={name} shape="round" /> : null}
                    </td>
                    <td>{stripWhatsAppFormatting(c.lastMessage?.content ?? '')}</td>
                    <td>
                      <StatusTag status={c.status} />
                    </td>
                    <td>
                      {assignee ? (
                        <RecordChip name={assignee} shape="round" />
                      ) : c.assigneeId ? null : (
                        <span className="text-muted-foreground">
                          {t('conversations.no_assignee')}
                        </span>
                      )}
                    </td>
                    <td data-testid="conversation-channel">{inbox}</td>
                    <td>
                      <div className="flex gap-1">
                        {c.labels?.map((l) => (
                          <ConversationLabelTag key={l.id} title={l.title} urgent={t('conversations.priority_urgent')} />
                        ))}
                      </div>
                    </td>
                    <td className="tabular-nums">
                      {fmt.date(c.lastActivityAt ?? c.updatedAt)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <ul className="divide-y divide-border">
            {visible.map((c) => {
              const isCurrent = c.id === selectedId
              const isChecked = selectedIds.has(c.id)
              const subtitle = stripWhatsAppFormatting(c.lastMessage?.content ?? '')
              const name = c.contact?.name || c.contact?.email || c.contact?.phoneNumber || '-'
              const inbox = inboxes.find((ib) => ib.id === c.inboxId)
              const assignee = assigneeLabel(c.assigneeId)
              return (
                <li key={c.id} className="group relative">
                  {/* Checkbox: slides over the avatar on hover or when something is selected */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      toggleSelect(c.id)
                    }}
                    aria-label={isChecked ? t('conversations.deselect') : t('conversations.select')}
                    aria-pressed={isChecked}
                    className={cn(
                      'absolute left-3 top-2 z-10 flex size-6 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-opacity focus-visible:opacity-100',
                      isChecked || selectedIds.size > 0
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100 max-sm:pointer-events-none',
                      isChecked && 'border-primary bg-primary text-primary-foreground',
                    )}
                    data-testid={`select-${c.id}`}
                  >
                    {isChecked ? (
                      <CheckSquare className="h-3.5 w-3.5" />
                    ) : (
                      <Square className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <Link
                    href={`/conversations/${c.id}`}
                    data-testid={`conv-${c.id}`}
                    prefetch={false}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={cn(
                      'flex min-h-10 w-full gap-2 px-3 py-2 transition-colors',
                      isChecked || isCurrent ? 'bg-primary/[0.04]' : 'hover:bg-foreground/[0.04]',
                    )}
                  >
                    <Avatar
                      className={cn(
                        'size-8 shrink-0 transition-opacity',
                        // Fade avatar when checkbox overlays it (selection mode active)
                        (isChecked || selectedIds.size > 0) && 'opacity-30 group-hover:opacity-30',
                      )}
                    >
                      <AvatarFallback>{initialsOf(name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate type-record font-medium">
                          <span className="mr-1.5 font-normal text-muted-foreground">
                            #{c.displayId}
                          </span>
                          {name}
                        </p>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatListTimestamp(c.lastActivityAt ?? c.updatedAt, fmt, t('conversations.yesterday_abbrev'))}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="min-w-0 flex-1 line-clamp-1 text-xs text-muted-foreground">
                          {subtitle || (
                            <span className="italic">{t('conversations.no_messages_yet')}</span>
                          )}
                        </p>
                        <StatusTag status={c.status} className="shrink-0" />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        {c.controlMode === 'BOT' ? (
                          <span
                            title={t('conversations.control_bot')}
                            className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary"
                          >
                            <Bot className="h-3 w-3" />
                            {t('conversations.control_bot_short')}
                          </span>
                        ) : null}
                        {assignee ? (
                          <span className="inline-flex min-w-0" data-testid="row-assignee">
                            <RecordChip name={assignee} shape="round" />
                          </span>
                        ) : null}
                        {inbox ? (
                          <span className="min-w-0 truncate text-xs text-muted-foreground">
                            {/* The channel first: one list holds WhatsApp, Instagram,
                                Messenger, Telegram and the website side by side. */}
                            <span data-testid="conversation-channel" className="font-medium">
                              {t(`inboxes.channel_${inbox.channelType.toLowerCase()}` as never)}
                            </span>
                            <span aria-hidden> · </span>
                            <span>{inbox.name}</span>
                          </span>
                        ) : null}
                        {c.slaStatus && c.slaStatus.state !== 'NOT_APPLICABLE' && c.slaStatus.state !== 'ON_TRACK' ? (
                          <SlaBadge slaStatus={c.slaStatus} t={t} fmt={fmt} />
                        ) : null}
                        {c.labels?.slice(0, 2).map((l) => (
                          <ConversationLabelTag key={l.id} title={l.title} urgent={t('conversations.priority_urgent')} />
                        ))}
                        {c.labels && c.labels.length > 2 ? (
                          <span className="text-xs text-muted-foreground">+{c.labels.length - 2}</span>
                        ) : null}
                      </div>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
        {cursor && visible && visible.length > 0 ? (
          <div className="p-3">
            <Button
              variant="outline"
              size="sm"
              className="w-full max-sm:h-10"
              onClick={() => load(false)}
              disabled={loading}
            >
              {t('conversations.load_more')}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** A filter of the panel: the label names the control (or the group of buttons) below it. */
function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  const id = React.useId()
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground"
    >
      <span id={id}>{label}</span>
      {children}
    </div>
  )
}

/** A label of the account as a tag; "Urgent" takes the alert tone. */
function ConversationLabelTag({ title, urgent }: { title: string; urgent: string }) {
  return (
    <Tag color={title.toLocaleLowerCase() === urgent.toLocaleLowerCase() ? 'orange' : 'gray'}>
      {title}
    </Tag>
  )
}

function SlaBadge({
  slaStatus,
  t,
  fmt,
}: {
  slaStatus: NonNullable<ConversationSummaryDTO['slaStatus']>
  t: ReturnType<typeof useTranslations>
  fmt: DateTimeTools
}) {
  const breached = slaStatus.state === 'BREACHED'
  const label =
    breached
      ? t('conversations.sla_breached')
      : `${t('conversations.sla_at_risk')}${
          // Second-level targets (a 60 s queue) read in seconds.
          slaStatus.secondsRemaining != null && slaStatus.secondsRemaining < 120
            ? ` (${slaStatus.secondsRemaining}s)`
            : slaStatus.minutesRemaining !== null
              ? ` (${slaStatus.minutesRemaining}m)`
              : ''
        }`
  return (
    <Tag
      color={breached ? 'red' : 'yellow'}
      title={
        slaStatus.targetAt
          ? `${t('conversations.sla_target')}: ${fmt.dateTime(slaStatus.targetAt)}`
          : undefined
      }
    >
      {label}
    </Tag>
  )
}

function formatListTimestamp(
  iso: string,
  fmt: DateTimeTools,
  yesterdayLabel: string,
): string {
  // Days are the account's days, so a late-evening conversation doesn't jump
  // to tomorrow for an operator in another zone.
  const now = new Date()
  const key = fmt.dayKey(iso)
  if (key === fmt.dayKey(now)) return fmt.time(iso)
  if (key === fmt.dayKey(new Date(now.getTime() - 86_400_000))) return yesterdayLabel
  const sameYear = fmt.date(iso, { year: 'numeric' }) === fmt.date(now, { year: 'numeric' })
  return fmt.date(iso, {
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : '2-digit',
  })
}

function BulkActionBar({
  count,
  busy,
  labels,
  onCancel,
  onAction,
  t,
}: {
  count: number
  busy: boolean
  labels: LabelDTO[]
  onCancel: () => void
  onAction: (a: BulkConversationActionInput) => void | Promise<void>
  t: ReturnType<typeof useTranslations>
}) {
  const statuses: ConversationStatus[] = ['OPEN', 'PENDING', 'RESOLVED']
  const priorities: Priority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT']
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-2 border-b border-border bg-primary-subtle/40 px-3 py-2.5"
      data-testid="bulk-action-bar"
    >
      <Button
        size="icon-sm"
        variant="ghost"
        onClick={onCancel}
        aria-label={t('conversations.bulk_clear_selection')}
        data-testid="bulk-cancel"
      >
        <X />
      </Button>
      <span className="text-sm font-medium">
        {t('conversations.bulk_selected', { count })}
      </span>

      <div className="flex w-full min-w-0 flex-wrap items-center gap-1">
        {/* Status */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              disabled={busy}
              className="inline-flex h-8 items-center max-sm:h-10 gap-1 rounded-md border border-border bg-background px-2 text-xs hover:bg-muted disabled:opacity-50"
              data-testid="bulk-status"
            >
              {t('conversations.bulk_status')} <ChevronDown className="h-3 w-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t('conversations.bulk_set_status')}</DropdownMenuLabel>
            {statuses.map((s) => (
              <DropdownMenuItem
                key={s}
                onClick={() => onAction({ type: 'STATUS', status: s })}
                data-testid={`bulk-status-${s}`}
              >
                {t(`conversation.${s.toLowerCase() as 'open' | 'pending' | 'resolved'}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Priority */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              disabled={busy}
              className="inline-flex h-8 items-center max-sm:h-10 gap-1 rounded-md border border-border bg-background px-2 text-xs hover:bg-muted disabled:opacity-50"
              data-testid="bulk-priority"
            >
              {t('conversations.bulk_priority')} <ChevronDown className="h-3 w-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t('conversations.bulk_set_priority')}</DropdownMenuLabel>
            {priorities.map((p) => (
              <DropdownMenuItem
                key={p}
                onClick={() => onAction({ type: 'PRIORITY', priority: p })}
              >
                {t(`conversations.priority_${p.toLowerCase() as 'low' | 'normal' | 'high' | 'urgent'}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Assign */}
        <Button
          size="sm"
          variant="outline"
          className="h-8 px-2 text-xs max-sm:h-10"
          disabled={busy}
          onClick={() => onAction({ type: 'ASSIGN', assigneeId: null })}
          aria-label={t('conversations.bulk_unassign')}
          title={t('conversations.bulk_unassign')}
        >
          <UserCheck className="h-3 w-3" /> {t('conversations.bulk_unassign')}
        </Button>

        {/* Labels */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              disabled={busy || labels.length === 0}
              className="inline-flex h-8 items-center max-sm:h-10 gap-1 rounded-md border border-border bg-background px-2 text-xs hover:bg-muted disabled:opacity-50"
              data-testid="bulk-label"
            >
              <Tag className="h-3 w-3" /> {t('conversations.bulk_label')} <ChevronDown className="h-3 w-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t('conversations.bulk_apply_label')}</DropdownMenuLabel>
            {labels.map((l) => (
              <DropdownMenuItem
                key={l.id}
                onClick={() =>
                  onAction({ type: 'APPLY_LABEL', labelId: l.id })
                }
                data-testid={`bulk-apply-label-${l.id}`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: l.color }}
                />
                {l.title}
              </DropdownMenuItem>
            ))}
            {labels.length === 0 ? null : <DropdownMenuSeparator />}
            <DropdownMenuLabel>{t('conversations.bulk_remove_label')}</DropdownMenuLabel>
            {labels.map((l) => (
              <DropdownMenuItem
                key={`rm-${l.id}`}
                onClick={() =>
                  onAction({ type: 'REMOVE_LABEL', labelId: l.id })
                }
              >
                <span
                  className="h-2 w-2 rounded-full opacity-50"
                  style={{ backgroundColor: l.color }}
                />
                {l.title}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
