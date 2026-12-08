import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

import { SidePanel } from './chrome'

function Example() {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir painel</button>
      {open && (
        <SidePanel title="Contato" closeLabel="Fechar" onClose={() => setOpen(false)}>
          <input aria-label="Nome" />
        </SidePanel>
      )}
    </>
  )
}

describe('SidePanel', () => {
  it('abre pelo teclado, fecha com Esc no modo modal e devolve o foco', async () => {
    const user = userEvent.setup()
    render(<Example />)
    const opener = screen.getByRole('button', { name: 'Abrir painel' })
    opener.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Contato' })).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('heading', { name: 'Contato' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })
})
