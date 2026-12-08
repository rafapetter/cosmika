// The field of a record panel. Typing over it, Tab to the next one, Escape back to the field, and
// an empty field that says what to do.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))

import { FieldRow } from './chrome'

function Two({ onSave }: { onSave: (f: string, v: string) => void }) {
  return (
    <>
      <FieldRow label="Cidade" value="Cotia" onSave={(v) => onSave('city', v)} testId="city" />
      <FieldRow label="Atividade" value="" onSave={(v) => onSave('activity', v)} testId="activity" />
    </>
  )
}

describe('FieldRow', () => {
  it('opens the editor with the typed character when typing over the focused field', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<Two onSave={save} />)
    screen.getByTestId('city').focus()
    await user.keyboard('Z')
    const input = screen.getByTestId('city-input') as HTMLInputElement
    expect(input.value).toBe('Z')
    await user.keyboard('ap{Enter}')
    expect(save).toHaveBeenCalledWith('city', 'Zap')
  })

  it('opens the next field in edit when Tab leaves the editor, saving the first', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<Two onSave={save} />)
    await user.click(screen.getByTestId('city'))
    await user.keyboard('{Tab}')
    expect(save).not.toHaveBeenCalled() // nothing changed
    expect(await screen.findByTestId('activity-input')).toHaveFocus()
  })

  it('hands focus back to the field on Escape, not to the page', async () => {
    const user = userEvent.setup()
    render(<Two onSave={vi.fn()} />)
    await user.click(screen.getByTestId('city'))
    await user.keyboard('{Escape}')
    expect(screen.getByTestId('city')).toHaveFocus()
  })

  it('hands focus back to the field on Enter', async () => {
    const user = userEvent.setup()
    render(<Two onSave={vi.fn()} />)
    await user.click(screen.getByTestId('city'))
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('city')).toHaveFocus()
  })

  it('says what to do in an empty field, instead of repeating its label', () => {
    render(<Two onSave={vi.fn()} />)
    expect(screen.getByTestId('activity')).toHaveTextContent('recordUi.fill_in')
    expect(screen.getByTestId('activity')).not.toHaveTextContent('Atividade')
  })

  it('keeps an empty read-only field blank', () => {
    render(<FieldRow label="Origem" testId="o" />)
    expect(screen.getByTestId('o')).toBeEmptyDOMElement()
  })

  it('opens a field of 40px below sm and an editor of 16px', async () => {
    const user = userEvent.setup()
    render(<Two onSave={vi.fn()} />)
    expect(screen.getByTestId('city').className).toContain('min-h-10')
    await user.click(screen.getByTestId('city'))
    expect(screen.getByTestId('city-input').className).toContain('text-base')
  })
})
