import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { messages } from '@cosmika/shared'
import { describe, expect, it, vi } from 'vitest'
import { Share2 } from 'lucide-react'

import { RecordTitleBar } from './chrome'
import { FavoriteButton, FavoriteNav, FavoritesProvider } from './favorites'
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: React.ComponentProps<'a'>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))
function Tree({ userId = 'u1', accountId = 'a1' }: { userId?: string; accountId?: string }) {
  return (
    <NextIntlClientProvider locale="pt-BR" messages={messages['pt-BR']}>
      <FavoritesProvider userId={userId} accountId={accountId} pathname="/flows">
        <FavoriteButton title="Fluxos" />
        <FavoriteNav collapsed={false} isAdmin />
      </FavoritesProvider>
    </NextIntlClientProvider>
  )
}
describe('favoritos locais', () => {
  it('salva e remove a página sem API e recupera a escolha ao montar', async () => {
    const user = userEvent.setup()
    const first = render(<Tree />)
    expect(screen.queryByRole('region', { name: 'Favoritos' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Adicionar aos favoritos' }))
    expect(screen.getByRole('link', { name: 'Fluxos' })).toHaveAttribute('href', '/flows')
    expect(JSON.parse(localStorage.getItem('cosmika.favorites:u1:a1')!)).toEqual([
      { href: '/flows', label: 'Fluxos' },
    ])
    first.unmount()
    render(<Tree />)
    await user.click(await screen.findByRole('button', { name: 'Tirar dos favoritos' }))
    expect(screen.queryByRole('link', { name: 'Fluxos' })).toBeNull()
  })
  it('isola a escolha por pessoa e conta e ignora conteúdo inválido', async () => {
    localStorage.setItem(
      'cosmika.favorites:u1:a1',
      JSON.stringify([
        { href: '/flows', label: 'Fluxos' },
        { href: '//external.test', label: 'Inválido' },
      ])
    )
    const view = render(<Tree />)
    expect(await screen.findByRole('link', { name: 'Fluxos' })).toBeInTheDocument()
    expect(screen.queryByText('Inválido')).toBeNull()
    view.rerender(<Tree accountId="a2" />)
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Fluxos' })).toBeNull())
    view.rerender(<Tree userId="u2" />)
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Fluxos' })).toBeNull())
  })
})

it('guarda fluxos diferentes pelo nome, mesmo com trilha no título', async () => {
  localStorage.clear()
  const user = userEvent.setup()
  const tree = (id: string, name: string) => (
    <NextIntlClientProvider locale="pt-BR" messages={messages['pt-BR']}>
      <FavoritesProvider userId="u1" accountId="a1" pathname={`/flows/${id}`}>
        <RecordTitleBar icon={Share2} title={<span>Fluxos / {name}</span>} favoriteLabel={name} />
        <FavoriteNav collapsed={false} isAdmin />
      </FavoritesProvider>
    </NextIntlClientProvider>
  )
  const view = render(tree('f1', 'Recepção'))
  await user.click(screen.getByTestId('page-favorite'))
  view.rerender(tree('f2', 'Retorno'))
  await user.click(screen.getByTestId('page-favorite'))
  expect(screen.getByRole('link', { name: 'Recepção' })).toHaveAttribute('href', '/flows/f1')
  expect(screen.getByRole('link', { name: 'Retorno' })).toHaveAttribute('href', '/flows/f2')
})

it('favorita o endereço pedido no lugar do caminho atual e some quando desligado', async () => {
  localStorage.clear()
  const user = userEvent.setup()
  const tree = (favorite: boolean) => (
    <NextIntlClientProvider locale="pt-BR" messages={messages['pt-BR']}>
      <FavoritesProvider userId="u1" accountId="a1" pathname="/conversations/cv1">
        <RecordTitleBar icon={Share2} title="Conversas" favoriteHref="/conversations" favorite={favorite} />
        <FavoriteNav collapsed={false} isAdmin />
      </FavoritesProvider>
    </NextIntlClientProvider>
  )
  const view = render(tree(true))
  await user.click(screen.getByTestId('page-favorite'))
  expect(screen.getByRole('link', { name: 'Conversas' })).toHaveAttribute('href', '/conversations')
  view.rerender(tree(false))
  expect(screen.queryByTestId('page-favorite')).toBeNull()
})
