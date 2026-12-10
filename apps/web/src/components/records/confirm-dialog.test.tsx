import * as React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { messages } from '@cosmika/shared'
import { expect, it } from 'vitest'

import { ConfirmDialog } from './confirm-dialog'

function Harness() {
  const [open, setOpen] = React.useState(false)
  return (
    <NextIntlClientProvider locale="pt-BR" messages={messages['pt-BR']}>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <ConfirmDialog
        open={open}
        title="Excluir fluxo"
        body="Não dá para desfazer."
        confirmLabel="Excluir"
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      />
    </NextIntlClientProvider>
  )
}

it('devolve o foco a quem abriu a confirmação ao cancelar', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const opener = screen.getByRole('button', { name: 'Abrir' })
  await user.click(opener)
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Cancelar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(opener).toHaveFocus())
})
