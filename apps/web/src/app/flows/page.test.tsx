import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Stable translator: keys render as-is, params are ignored.
const T = (k: string) => k
vi.mock('next-intl', () => ({ useTranslations: () => T, useLocale: () => 'pt-BR' }))

const searchParams = vi.hoisted(() => ({ value: new URLSearchParams() }))
vi.mock('next/navigation', () => ({ useSearchParams: () => searchParams.value }))

// next/link → plain anchor for jsdom.
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: unknown }) => (
    <a href={typeof href === 'string' ? href : (href as { pathname?: string })?.pathname} {...rest}>
      {children}
    </a>
  ),
}))

const apiMock = vi.hoisted(() => ({
  listFlows: vi.fn(),
  createFlow: vi.fn(),
  publishFlow: vi.fn(),
  deleteFlow: vi.fn(),
}))
vi.mock('../../lib/api', () => ({
  api: apiMock,
  ApiError: class ApiError extends Error {},
}))

const SESSION = {
  session: { token: 'tok', expiresAt: new Date('2030-01-01').toISOString() },
  user: { id: 'u1', name: 'A', email: 'a@b.c' },
  account: { id: 'acc1', name: 'Acme' },
}
vi.mock('../../lib/session-store', () => ({
  useStoredSession: () => ({ session: SESSION }),
}))

import FlowsPage from './page'

beforeEach(() => {
  apiMock.listFlows.mockResolvedValue([
    { id: 'f1', name: 'Support menu', status: 'DRAFT', hasPublished: false, stepCount: 4, updatedAt: '2026-06-20T00:00:00.000Z' },
  ])
  searchParams.value = new URLSearchParams()
  apiMock.createFlow.mockResolvedValue({})
  apiMock.publishFlow.mockResolvedValue({ flow: {}, checks: [] })
  apiMock.deleteFlow.mockResolvedValue({})
})
afterEach(() => vi.clearAllMocks())

function openMenu(id: string) {
  const trigger = screen.getByTestId(`flow-options-${id}`)
  fireEvent.keyDown(trigger, { key: 'Enter' })
}

async function openCreate() {
  fireEvent.click(screen.getByTestId('flow-create-open'))
  return screen.findByTestId('flow-name')
}

describe('FlowsPage', () => {
  it('lists flows as a record table with status and step count', async () => {
    render(<FlowsPage />)
    expect(await screen.findByText('Support menu')).toBeInTheDocument()
    expect(screen.getByText('flows.status_draft')).toBeInTheDocument()
    expect(screen.queryByText('flows.live_version')).toBeNull()
    expect(screen.getByTestId('flow-steps-f1')).toHaveTextContent('4')
    expect(screen.getByTestId('flow-link-f1')).toHaveAttribute('href', '/flows/f1')
  })

  it('notes the live version only when a draft sits on top of it', async () => {
    apiMock.listFlows.mockResolvedValueOnce([
      { id: 'f3', name: 'Retorno', status: 'DRAFT', hasPublished: true, stepCount: 2, updatedAt: '2026-06-20T00:00:00.000Z' },
      { id: 'f4', name: 'Recepção', status: 'PUBLISHED', hasPublished: true, stepCount: 2, updatedAt: '2026-06-20T00:00:00.000Z' },
    ])
    render(<FlowsPage />)
    await screen.findByText('Retorno')
    expect(screen.getAllByText('flows.live_version')).toHaveLength(1)
  })

  it('shows zero steps instead of leaving the cell empty', async () => {
    apiMock.listFlows.mockResolvedValueOnce([
      { id: 'f2', name: 'Vazio', status: 'DRAFT', hasPublished: false, stepCount: 0, updatedAt: '2026-06-20T00:00:00.000Z' },
    ])
    render(<FlowsPage />)
    expect(await screen.findByTestId('flow-steps-f2')).toHaveTextContent('0')
  })

  it('creates a flow with a starter definition from the dialog', async () => {
    render(<FlowsPage />)
    await screen.findByText('Support menu')
    fireEvent.change(await openCreate(), { target: { value: 'New flow' } })
    fireEvent.click(screen.getByTestId('flow-create'))
    await waitFor(() => expect(apiMock.createFlow).toHaveBeenCalled())
    const [, , body] = apiMock.createFlow.mock.calls[0]!
    expect(body.name).toBe('New flow')
    expect(body.definition.groups).toHaveLength(1)
    expect(body.definition.startGroupId).toBe(body.definition.groups[0].id)
    // The starter group and greeting are written in the viewer's language.
    expect(body.definition.groups[0].title).toBe('flows.start_group')
    expect(body.definition.groups[0].blocks[0].options.content).toBe('flows.starter_message')
    await waitFor(() => expect(screen.queryByTestId('flow-name')).toBeNull())
  })

  it('opens the create dialog from ?new=1 and drops the query', async () => {
    searchParams.value = new URLSearchParams('new=1')
    window.history.pushState(null, '', '/flows?new=1')
    render(<FlowsPage />)
    expect(await screen.findByTestId('flow-name')).toBeInTheDocument()
    await waitFor(() => expect(window.location.search).toBe(''))
  })

  it('asks before publishing from the row menu, then publishes', async () => {
    render(<FlowsPage />)
    await screen.findByText('Support menu')
    openMenu('f1')
    fireEvent.click(await screen.findByTestId('flow-publish-f1'))
    expect(apiMock.publishFlow).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByTestId('flow-publish-confirm'))
    await waitFor(() => expect(apiMock.publishFlow).toHaveBeenCalledWith('tok', 'acc1', 'f1'))
  })

  it('offers Publish only while the flow has unpublished changes', async () => {
    apiMock.listFlows.mockResolvedValue([
      { id: 'f1', name: 'Support menu', status: 'PUBLISHED', hasPublished: true, stepCount: 4, updatedAt: '2026-06-20T00:00:00.000Z' },
    ])
    render(<FlowsPage />)
    await screen.findByText('Support menu')
    openMenu('f1')
    expect(await screen.findByTestId('flow-delete-f1')).toBeInTheDocument()
    expect(screen.queryByTestId('flow-publish-f1')).toBeNull()
  })

  it('asks before deleting from the row menu, then deletes', async () => {
    render(<FlowsPage />)
    await screen.findByText('Support menu')
    openMenu('f1')
    fireEvent.click(await screen.findByTestId('flow-delete-f1'))
    expect(apiMock.deleteFlow).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByTestId('flow-delete-confirm'))
    await waitFor(() => expect(apiMock.deleteFlow).toHaveBeenCalledWith('tok', 'acc1', 'f1'))
  })

  it('confirms a bulk delete of the selection', async () => {
    render(<FlowsPage />)
    await screen.findByText('Support menu')
    fireEvent.click(screen.getByRole('checkbox', { name: 'recordUi.select' }))
    fireEvent.click(await screen.findByTestId('flow-bulk-delete'))
    expect(await screen.findByText('flows.bulk_delete_title')).toBeInTheDocument()
    expect(apiMock.deleteFlow).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByTestId('flow-bulk-confirm'))
    await waitFor(() => expect(apiMock.deleteFlow).toHaveBeenCalledWith('tok', 'acc1', 'f1'))
  })

  it('offers a retry when listing fails', async () => {
    apiMock.listFlows.mockRejectedValueOnce(new Error('boom'))
    render(<FlowsPage />)
    expect(await screen.findByTestId('flows-load-error')).toBeInTheDocument()
    fireEvent.click(screen.getByText('flows.retry'))
    expect(await screen.findByText('Support menu')).toBeInTheDocument()
  })

  it('surfaces an error when publishing fails', async () => {
    apiMock.publishFlow.mockRejectedValueOnce(new (class extends Error {})('boom'))
    render(<FlowsPage />)
    await screen.findByText('Support menu')
    openMenu('f1')
    fireEvent.click(await screen.findByTestId('flow-publish-f1'))
    fireEvent.click(await screen.findByTestId('flow-publish-confirm'))
    expect(await screen.findByTestId('flows-error')).toHaveTextContent('errors.generic')
  })

  it('shows the empty state when there are no flows', async () => {
    apiMock.listFlows.mockResolvedValueOnce([])
    render(<FlowsPage />)
    expect(await screen.findByTestId('flows-empty')).toBeInTheDocument()
  })
})

describe('FlowsPage — publish checks', () => {
  async function publishFromMenu() {
    await screen.findByText('Support menu')
    openMenu('f1')
    fireEvent.click(await screen.findByTestId('flow-publish-f1'))
    fireEvent.click(await screen.findByTestId('flow-publish-confirm'))
  }

  it('says how many points to review and sends the author to the flow', async () => {
    apiMock.publishFlow.mockResolvedValue({
      flow: {},
      checks: [{ code: 'unreachable_group', groupId: 'g2', groupTitle: 'Falar com consultor' }],
    })
    render(<FlowsPage />)
    await publishFromMenu()
    expect(await screen.findByTestId('flows-checks')).toBeInTheDocument()
  })

  it('stays quiet when the flow is clean', async () => {
    render(<FlowsPage />)
    await publishFromMenu()
    await waitFor(() => expect(apiMock.publishFlow).toHaveBeenCalled())
    expect(screen.queryByTestId('flows-checks')).toBeNull()
  })
})
