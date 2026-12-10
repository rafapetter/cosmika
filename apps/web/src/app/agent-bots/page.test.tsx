import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const T = (k: string, p?: Record<string, unknown>) => (p ? `${k} ${JSON.stringify(p)}` : k)
vi.mock('next-intl', () => ({ useTranslations: () => T, useLocale: () => 'pt' }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

const apiMock = vi.hoisted(() => ({ listAgentBots: vi.fn() }))
vi.mock('../../lib/api', () => ({ api: apiMock, ApiError: class ApiError extends Error {} }))
vi.mock('../../lib/session-store', () => ({
  useStoredSession: () => ({ ready: true, session: { session: { token: 't' }, account: { id: 'acc1' } } }),
}))

import AgentBotsListPage from './page'

const bot = (over: Record<string, unknown>) => ({
  id: 'b1',
  name: 'Financeiro',
  description: null,
  systemPrompt: 'Você é a Ana, do Financeiro.',
  model: 'claude-haiku-4-5',
  isActive: true,
  inboxCount: 1,
  costLast24hUsd: 0,
  dailyBudgetUsd: 10,
  knowledgeTags: ['financeiro', 'anuidade'],
  knowledgeArticleCount: 4,
  ...over,
})

describe('AgentBotsListPage', () => {
  it("shows each agent's persona and its own knowledge base", async () => {
    apiMock.listAgentBots.mockResolvedValue([
      bot({}),
      bot({ id: 'b2', name: 'Cadastro', description: 'Bruno, do Cadastro.', knowledgeTags: [], knowledgeArticleCount: 9 }),
    ])
    render(<AgentBotsListPage />)
    expect(await screen.findByTestId('bot-b1-persona')).toHaveTextContent('Você é a Ana, do Financeiro.')
    expect(screen.getByTestId('bot-b1-knowledge')).toHaveTextContent(
      'agentBots.knowledge_base_tags {"tags":"financeiro, anuidade","count":4}',
    )
    expect(screen.getByTestId('bot-b2-persona')).toHaveTextContent('Bruno, do Cadastro.')
    expect(screen.getByTestId('bot-b2-knowledge')).toHaveTextContent('agentBots.knowledge_base_all {"count":9}')
  })

  it('lists model, status, channels, spend and daily limit, with a 4px bar proportional to the limit', async () => {
    apiMock.listAgentBots.mockResolvedValue([
      bot({ costLast24hUsd: 2.5, dailyBudgetUsd: 10, inboxCount: 0 }),
      bot({ id: 'b3', name: 'Parado', isActive: false, inboxCount: 3, costLast24hUsd: 30, dailyBudgetUsd: 10 }),
    ])
    render(<AgentBotsListPage />)
    await screen.findByTestId('bot-b1')
    const rows = screen.getAllByRole('row')
    expect(rows[1]).toHaveTextContent('Claude Haiku 4.5')
    expect(rows[1]).toHaveTextContent('agentBots.is_active')
    expect(rows[1]).toHaveTextContent('recordUi.no_channels')
    expect(rows[2]).toHaveTextContent('agentBots.inactive')
    expect(rows[2]).toHaveTextContent('3')
    const bars = screen.getAllByRole('progressbar')
    expect(bars[0]).toHaveAttribute('aria-valuenow', '25')
    expect(bars[0]).toHaveClass('h-1')
    expect(bars[1]).toHaveAttribute('aria-valuenow', '100')
  })
})
