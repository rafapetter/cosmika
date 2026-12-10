// The list/table choice lives in localStorage and the layout hands it to the
// list; opening a conversation always shows the list in Box mode.
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let pathname = '/conversations'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))
vi.mock('./_list-pane', () => ({
  ConversationListPane: ({
    mode,
    onModeChange,
  }: {
    mode: string
    onModeChange: (m: 'box' | 'table') => void
  }) => (
    <button data-testid="pane" data-mode={mode} onClick={() => onModeChange('table')}>
      pane
    </button>
  ),
}))

import ConversationsLayout from './layout'

beforeEach(() => {
  localStorage.clear()
  pathname = '/conversations'
})

describe('ConversationsLayout mode', () => {
  it('starts in Box and stores the choice under cosmika.conversations-mode', async () => {
    render(<ConversationsLayout>detail</ConversationsLayout>)
    expect(screen.getByTestId('pane').dataset.mode).toBe('box')
    await userEvent.setup().click(screen.getByTestId('pane'))
    expect(localStorage.getItem('cosmika.conversations-mode')).toBe('table')
    expect(screen.getByTestId('pane').dataset.mode).toBe('table')
  })

  it('reads the stored choice', async () => {
    localStorage.setItem('cosmika.conversations-mode', 'table')
    render(<ConversationsLayout>detail</ConversationsLayout>)
    await waitFor(() => expect(screen.getByTestId('pane').dataset.mode).toBe('table'))
  })

  it('shows the list in Box when a conversation is open', () => {
    localStorage.setItem('cosmika.conversations-mode', 'table')
    pathname = '/conversations/cv1'
    render(<ConversationsLayout>detail</ConversationsLayout>)
    expect(screen.getByTestId('pane').dataset.mode).toBe('box')
  })
})
