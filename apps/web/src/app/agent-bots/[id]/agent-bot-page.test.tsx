import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const T = (k: string) => k
vi.mock('next-intl', () => ({ useTranslations: () => T, useLocale: () => 'pt' }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useParams: () => ({ id: 'b1' }),
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('../../../components/records/favorites', () => ({ FavoriteButton: () => null }))

const apiMock = vi.hoisted(() => ({ getAgentBot: vi.fn(), updateAgentBot: vi.fn(), deleteAgentBot: vi.fn() }))
vi.mock('../../../lib/api', () => ({ api: apiMock, ApiError: class ApiError extends Error {} }))
vi.mock('../../../lib/session-store', () => ({
  useStoredSession: () => ({ ready: true, session: { session: { token: 't' }, account: { id: 'acc1' } } }),
}))

import AgentBotDetailPage from './page'

const bot = {
  id: 'b1',
  name: 'Financeiro',
  description: null,
  systemPrompt: 'Prompt',
  model: 'claude-haiku-4-5',
  isActive: true,
  inboxCount: 2,
  costLast24hUsd: 1,
  dailyBudgetUsd: 4,
  autoSafeConfidenceThreshold: 80,
  toolsEnabled: [],
  knowledgeTags: ['financeiro'],
  knowledgeArticleCount: 3,
}

describe('AgentBotDetailPage', () => {
  it('shows the breadcrumb, the spend bar and keeps knowledge tags editable and saved', async () => {
    apiMock.getAgentBot.mockResolvedValue(bot)
    apiMock.updateAgentBot.mockResolvedValue(bot)
    render(<AgentBotDetailPage />)
    const tags = (await screen.findByTestId('bot-knowledge-tags')) as HTMLInputElement
    expect(screen.getByRole('link', { name: 'agentBots.title' })).toHaveAttribute('href', '/agent-bots')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
    expect(tags.value).toBe('financeiro')
    fireEvent.change(tags, { target: { value: 'financeiro, anuidade' } })
    fireEvent.click(screen.getByTestId('save-bot'))
    await waitFor(() => expect(apiMock.updateAgentBot).toHaveBeenCalled())
    expect(apiMock.updateAgentBot.mock.calls[0]![3]).toMatchObject({
      knowledgeTags: ['financeiro', 'anuidade'],
      model: 'claude-haiku-4-5',
    })
  })
})
