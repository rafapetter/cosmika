// The conversation detail: a 48px header with the contact chip, and the
// contact panel that the chip opens (400px, Esc closes, focus comes back).
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// One stable function: a new `t` per render would reload the page forever.
const T = (key: string) => key
vi.mock('next-intl', () => ({
  useTranslations: () => T,
  useLocale: () => 'pt-BR',
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
const ROUTER = { push: vi.fn(), replace: vi.fn() }
const PARAMS = { id: 'cv1' }
vi.mock('next/navigation', () => ({
  useRouter: () => ROUTER,
  useParams: () => PARAMS,
}))
vi.mock('../../../lib/use-realtime', () => ({ useRealtime: () => {} }))
const STORED = {
  session: { token: 't' },
  account: { id: 'acc1' },
  user: { id: 'u1', email: 'eu@x.com', fullName: 'Eu' },
  membership: { role: 'ADMINISTRATOR' },
}
vi.mock('../../../lib/session-store', () => ({
  useStoredSession: () => ({ session: STORED, ready: true }),
}))
vi.mock('./_thread', () => ({ Thread: () => <div data-testid="thread" /> }))
vi.mock('./_composer', () => ({ Composer: () => <div data-testid="composer" /> }))
vi.mock('./_protocol', () => ({ ProtocolBadge: () => null }))
vi.mock('./_ai-panel', () => ({ AiPanel: () => null }))

const conversation = {
  id: 'cv1',
  displayId: 8442,
  accountId: 'acc1',
  inboxId: 'inb1',
  status: 'OPEN',
  controlMode: 'HUMAN',
  priority: null,
  contact: {
    id: 'ct1',
    name: 'Depto TI',
    email: null,
    phoneNumber: '5519',
    customAttributes: { ultimo_pedido: '2026-03-15', responsavel: 'Ana' },
  },
  inbox: { id: 'inb1', name: 'WhatsApp', channelType: 'WHATSAPP' },
  assignee: null,
  assigneeId: null,
  labels: [],
  aiTags: [],
  aiSummary: null,
  protocol: null,
  forwardedFrom: null,
  customAttributes: { prioridade_interna: 'alta' },
  messagingWindow: null,
  createdAt: '2026-08-21T12:00:00.000Z',
  updatedAt: '2026-08-21T12:00:00.000Z',
}

const updateConversation = vi.fn()
const listCustomAttributes = vi.fn()
vi.mock('../../../lib/api', () => {
  const none = () => Promise.resolve([])
  const api = new Proxy(
    {
      getConversation: () => Promise.resolve(conversation),
      listMessages: () => Promise.resolve({ data: [], nextCursor: null }),
      getAiSession: () => Promise.resolve({ session: null, recentToolCalls: [] }),
      listConversations: () => Promise.resolve({ data: [], nextCursor: null }),
      getAccount: () => Promise.resolve({ members: [] }),
      updateConversation: (...a: unknown[]) => updateConversation(...a),
      listCustomAttributes: (...a: unknown[]) => listCustomAttributes(...a),
    } as Record<string, unknown>,
    { get: (target, key: string) => target[key] ?? none },
  )
  return {
    api,
    ApiError: class extends Error {
      status = 500
    },
  }
})

import ConversationDetailPage from './page'

beforeEach(() => {
  updateConversation.mockReset().mockResolvedValue({ ...conversation, status: 'RESOLVED' })
  listCustomAttributes
    .mockReset()
    .mockImplementation((_t: string, _a: string, target: string) =>
      Promise.resolve(
        target === 'CONTACT'
          ? [{ key: 'responsavel', label: 'Gestor da conta' }]
          : [{ key: 'prioridade_interna', label: 'Urgência combinada' }],
      ),
    )
})

describe('conversation detail', () => {
  it('shows the contact chip in the header and keeps the panel closed', async () => {
    render(<ConversationDetailPage />)
    const title = await screen.findByTestId('conversation-title')
    expect(title).toHaveTextContent('Depto TI')
    expect(screen.queryByTestId('conversation-sidebar')).not.toBeInTheDocument()
    expect(screen.getByTestId('header-resolve')).toBeInTheDocument()
  })

  it('opens the contact panel from the chip and closes it with Esc, giving focus back', async () => {
    const user = userEvent.setup()
    render(<ConversationDetailPage />)
    const chip = await screen.findByRole('button', { name: /Depto TI/ })
    chip.focus()
    await user.keyboard('{Enter}')
    const panel = await screen.findByTestId('conversation-sidebar')
    expect(panel).toBeInTheDocument()
    expect(screen.getByTestId('details-close')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('conversation-sidebar')).not.toBeInTheDocument())
    expect(chip).toHaveFocus()
  })

  it('closes with the close button too', async () => {
    const user = userEvent.setup()
    render(<ConversationDetailPage />)
    await user.click(await screen.findByRole('button', { name: /Depto TI/ }))
    await user.click(await screen.findByTestId('details-close'))
    expect(screen.queryByTestId('conversation-sidebar')).not.toBeInTheDocument()
  })

  it('writes section titles without capitals forced by the style', async () => {
    const user = userEvent.setup()
    render(<ConversationDetailPage />)
    await user.click(await screen.findByRole('button', { name: /Depto TI/ }))
    const panel = await screen.findByTestId('conversation-sidebar')
    expect(panel.innerHTML).not.toMatch(/uppercase/)
  })

  it('names contact attributes by their definition and falls back to a readable label', async () => {
    const user = userEvent.setup()
    render(<ConversationDetailPage />)
    await user.click(await screen.findByRole('button', { name: /Depto TI/ }))
    expect(await screen.findByText('Gestor da conta')).toBeInTheDocument()
    expect(screen.getByText('Último pedido')).toBeInTheDocument()
    expect(listCustomAttributes).toHaveBeenCalledWith('t', 'acc1', 'CONTACT')
  })

  it('looks conversation attributes up under the conversation target', async () => {
    const user = userEvent.setup()
    render(<ConversationDetailPage />)
    await user.click(await screen.findByRole('button', { name: /Depto TI/ }))
    expect(await screen.findByText('Urgência combinada')).toBeInTheDocument()
    expect(listCustomAttributes).toHaveBeenCalledWith('t', 'acc1', 'CONVERSATION')
  })

  it('resolves from the header and never offers to reopen a closed conversation', async () => {
    const user = userEvent.setup()
    render(<ConversationDetailPage />)
    await user.click(await screen.findByTestId('header-resolve'))
    expect(updateConversation).toHaveBeenCalledWith('t', 'acc1', 'cv1', { status: 'RESOLVED' })
    await waitFor(() => expect(screen.queryByTestId('header-resolve')).not.toBeInTheDocument())
    expect(screen.queryByTestId('header-reopen')).not.toBeInTheDocument()
  })
})
