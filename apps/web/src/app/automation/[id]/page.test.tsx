import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const replace = vi.hoisted(() => vi.fn())
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  useParams: () => ({ id: 'r1' }),
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

const apiMock = vi.hoisted(() => ({
  getAutomationRule: vi.fn(),
  deleteAutomationRule: vi.fn(),
}))
vi.mock('../../../lib/api', () => ({ api: apiMock, ApiError: class ApiError extends Error {} }))
vi.mock('../../../lib/api-error', () => ({ apiErrorText: () => 'erro' }))
vi.mock('../../../lib/session-store', () => ({
  useStoredSession: () => ({ ready: true, session: { session: { token: 't' }, account: { id: 'acc1' } } }),
}))

import EditAutomationRulePage from './page'

describe('EditAutomationRulePage', () => {
  it('shows the breadcrumb and deletes only after the dialog is confirmed', async () => {
    apiMock.getAutomationRule.mockResolvedValue({
      id: 'r1',
      name: 'Resposta automática',
      description: null,
      triggerEvent: 'MESSAGE_CREATED',
      isActive: true,
      runOncePerConversation: true,
      conditions: [],
      actions: [{ kind: 'ADD_TAG', value: 'x' }],
    })
    apiMock.deleteAutomationRule.mockResolvedValue(undefined)
    render(<EditAutomationRulePage />)
    const title = await screen.findByRole('heading', { level: 1 })
    expect(title).toHaveTextContent('automation.title / Resposta automática')
    await userEvent.click(screen.getByTestId('delete-rule'))
    expect(apiMock.deleteAutomationRule).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByTestId('delete-rule-confirm'))
    await waitFor(() => expect(apiMock.deleteAutomationRule).toHaveBeenCalledWith('t', 'acc1', 'r1'))
    expect(replace).toHaveBeenCalledWith('/automation')
  })
})
