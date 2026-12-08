import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (k: string) => k,
  useLocale: () => 'pt-BR',
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

const apiMock = vi.hoisted(() => ({
  listAutomationRules: vi.fn(),
  updateAutomationRule: vi.fn(),
}))
vi.mock('../../lib/api', () => ({ api: apiMock, ApiError: class ApiError extends Error {} }))
vi.mock('../../lib/session-store', () => ({
  useStoredSession: () => ({ ready: true, session: { session: { token: 't' }, account: { id: 'acc1' } } }),
}))

import AutomationListPage from './page'

const rule = (over: Record<string, unknown>) => ({
  id: 'r1',
  name: 'Resposta automática',
  triggerEvent: 'MESSAGE_CREATED',
  isActive: true,
  actions: [{ kind: 'ADD_TAG', value: 'a' }, { kind: 'SEND_REPLY', value: 'b' }],
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...over,
})

describe('AutomationListPage', () => {
  it('lists rules as records with trigger, action count and status', async () => {
    apiMock.listAutomationRules.mockResolvedValue([rule({}), rule({ id: 'r2', name: 'Triagem', isActive: false })])
    render(<AutomationListPage />)
    const link = await screen.findByTestId('rule-r1')
    expect(link).toHaveAttribute('href', '/automation/r1')
    const row = link.closest('tr') as HTMLElement
    expect(within(row).getByText('automation.trigger_MESSAGE_CREATED')).toBeInTheDocument()
    expect(within(row).getByText('2')).toBeInTheDocument()
    expect(within(row).getByText('automation.is_active')).toBeInTheDocument()
    const paused = screen.getByTestId('rule-r2').closest('tr') as HTMLElement
    expect(within(paused).getByText('recordUi.paused')).toBeInTheDocument()
    expect(screen.getByTestId('create-rule')).toHaveAttribute('href', '/automation/new')
  })

  it('pauses an active rule from the row menu', async () => {
    apiMock.listAutomationRules.mockResolvedValue([rule({})])
    apiMock.updateAutomationRule.mockResolvedValue({})
    render(<AutomationListPage />)
    await screen.findByTestId('rule-r1')
    await userEvent.click(screen.getByTestId('rule-menu-r1'))
    await userEvent.click(await screen.findByTestId('rule-toggle-r1'))
    await waitFor(() =>
      expect(apiMock.updateAutomationRule).toHaveBeenCalledWith('t', 'acc1', 'r1', { isActive: false }),
    )
  })

  it('shows the empty message', async () => {
    apiMock.listAutomationRules.mockResolvedValue([])
    render(<AutomationListPage />)
    expect(await screen.findByTestId('rules-empty')).toHaveTextContent('automation.empty')
  })
})
