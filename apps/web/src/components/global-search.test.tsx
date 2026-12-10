import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { messages } from '@cosmika/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ session: true }))
const search = vi.hoisted(() => vi.fn())
const push = vi.hoisted(() => vi.fn())
const session = {
  session: { token: 'local' },
  user: { id: 'u1' },
  account: { id: 'a1' },
  membership: { role: 'ADMINISTRATOR' },
}
vi.mock('../lib/api', () => ({ api: { search } }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('../lib/session-store', () => ({
  useStoredSession: () => ({ session: state.session ? session : null }),
}))
import { GlobalSearch } from './global-search'
import { CommandMenu } from './command-menu'

function setup() {
  return render(
    <NextIntlClientProvider locale="pt-BR" messages={messages['pt-BR']}>
      <GlobalSearch />
      <CommandMenu />
    </NextIntlClientProvider>
  )
}
beforeEach(() => {
  vi.clearAllMocks()
  state.session = true
  session.membership.role = 'ADMINISTRATOR'
  search.mockResolvedValue({ hits: [] })
})
describe('menu de comandos', () => {
  it('oculta o gatilho sem sessão', () => {
    state.session = false
    setup()
    expect(screen.queryByTestId('global-search-trigger')).toBeNull()
  })
  it('abre pelo gatilho e fecha com Esc devolvendo o foco', async () => {
    setup()
    const user = userEvent.setup()
    const trigger = screen.getByTestId('global-search-trigger')
    await user.click(trigger)
    expect(screen.getByTestId('command-menu')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByTestId('command-menu')).toBeNull()
    expect(trigger).toHaveFocus()
  })
  it('abre com Ctrl+K e Cmd+K, navega por setas e Enter', async () => {
    setup()
    const user = userEvent.setup()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    await user.type(screen.getByTestId('global-search-input'), 'fluxos')
    await user.keyboard('{ArrowDown}{ArrowUp}{Enter}')
    expect(push).toHaveBeenCalledWith('/flows')
    fireEvent.keyDown(window, { key: 'k', metaKey: true })
    expect(screen.getByTestId('command-menu')).toBeInTheDocument()
  })
  it.each([{ ctrlKey: true }, { metaKey: true }])('alterna com o atalho %o', (modifier) => {
    setup()
    fireEvent.keyDown(window, { key: 'k', ...modifier })
    expect(screen.getByTestId('command-menu')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'k', ...modifier })
    expect(screen.queryByTestId('command-menu')).toBeNull()
  })
  it('espera 200ms e busca somente a partir de dois caracteres', async () => {
    vi.useFakeTimers()
    try {
      setup()
      fireEvent.click(screen.getByTestId('global-search-trigger'))
      fireEvent.change(screen.getByTestId('global-search-input'), { target: { value: 'z' } })
      await act(async () => {
        vi.advanceTimersByTime(220)
      })
      expect(search).not.toHaveBeenCalled()
      search.mockResolvedValue({
        hits: [{ kind: 'contact', id: 'c1', title: 'Zélia Teste', subtitle: 'zelia@exemplo.test' }],
      })
      fireEvent.change(screen.getByTestId('global-search-input'), { target: { value: 'ze' } })
      await act(async () => {
        vi.advanceTimersByTime(199)
      })
      expect(search).not.toHaveBeenCalled()
      await act(async () => {
        vi.advanceTimersByTime(1)
      })
      expect(search).toHaveBeenCalledWith('local', 'a1', 'ze')
      fireEvent.click(screen.getByText('Zélia Teste'))
      expect(push).toHaveBeenCalledWith('/contacts/c1')
    } finally {
      vi.useRealTimers()
    }
  })
  it('ignora uma resposta antiga que chega depois da busca atual', async () => {
    vi.useFakeTimers()
    try {
      let resolveOld!: (value: { hits: unknown[] }) => void
      search.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveOld = resolve
          })
      )
      setup()
      fireEvent.click(screen.getByTestId('global-search-trigger'))
      const input = screen.getByTestId('global-search-input')
      fireEvent.change(input, { target: { value: 'primeira' } })
      await act(async () => {
        vi.advanceTimersByTime(200)
      })
      search.mockResolvedValueOnce({
        hits: [{ kind: 'contact', id: 'c2', title: 'Resultado atual' }],
      })
      fireEvent.change(input, { target: { value: 'segunda' } })
      await act(async () => {
        vi.advanceTimersByTime(200)
      })
      await act(async () => {
        resolveOld({ hits: [{ kind: 'contact', id: 'c1', title: 'Resultado antigo' }] })
      })
      expect(screen.getByText('Resultado atual')).toBeInTheDocument()
      expect(screen.queryByText('Resultado antigo')).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
  it('mostra a um operador só o que ele pode abrir, inclusive nos comandos de criação', async () => {
    session.membership.role = 'AGENT'
    setup()
    const user = userEvent.setup()
    await user.click(screen.getByTestId('global-search-trigger'))
    expect(screen.queryByRole('option', { name: 'Assistente' })).toBeNull()
    expect(screen.queryByRole('option', { name: 'Fluxos' })).toBeNull()
    expect(screen.queryByRole('option', { name: 'Regra de automação' })).toBeNull()
    await user.click(screen.getByRole('option', { name: 'Contato' }))
    expect(push).toHaveBeenCalledWith('/contacts/new')
  })
  it('mostra erro de busca sem manter resultados anteriores', async () => {
    search.mockRejectedValue(new Error('offline'))
    setup()
    const user = userEvent.setup()
    await user.click(screen.getByTestId('global-search-trigger'))
    await user.type(screen.getByTestId('global-search-input'), 'zz')
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível buscar.')
    )
  })
})
