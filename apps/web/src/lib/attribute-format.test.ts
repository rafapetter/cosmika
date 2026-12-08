import { describe, expect, it } from 'vitest'

import { humanizeAttrKey, humanizeAttrValue } from './attribute-format'

const words = { yes: 'Sim', no: 'Não' }

describe('attribute formatting', () => {
  it('reads keys the way a person writes them', () => {
    expect(humanizeAttrKey('compra_recorrente')).toBe('Compra recorrente')
    expect(humanizeAttrKey('compraRecorrente')).toBe('Compra recorrente')
    expect(humanizeAttrKey('ultimo-pedido')).toBe('Último pedido')
    expect(humanizeAttrKey('endereco_de_entrega')).toBe('Endereço de entrega')
    expect(humanizeAttrKey('___')).toBe('___')
    expect(humanizeAttrKey('responsavel')).toBe('Responsável')
  })

  it('prefers the name registered in the definition over the readable fallback', () => {
    expect(humanizeAttrKey('responsavel', 'Gestor da conta')).toBe('Gestor da conta')
    expect(humanizeAttrKey('responsavel', ' ')).toBe('Responsável')
    expect(humanizeAttrKey('responsavel', undefined)).toBe('Responsável')
  })

  it('turns booleans, saved as text or not, into yes and no', () => {
    expect(humanizeAttrValue(false, 'pt-BR', words)).toBe('Não')
    expect(humanizeAttrValue('true', 'pt-BR', words)).toBe('Sim')
  })

  it('writes a stored slug as a word and leaves ordinary text alone', () => {
    expect(humanizeAttrValue('pessoa_fisica', 'pt-BR', words)).toBe('Pessoa fisica')
    expect(humanizeAttrValue('servico', 'pt-BR', words)).toBe('Serviço')
    expect(humanizeAttrValue('papel.e.celulose', 'pt-BR', words)).toBe('Papel e celulose')
    expect(humanizeAttrValue('exemplo.com.br', 'pt-BR', words)).toBe('exemplo.com.br')
    expect(humanizeAttrValue('gerente', 'pt-BR', words)).toBe('gerente')
    expect(humanizeAttrValue('Gerente de compras', 'pt-BR', words)).toBe('Gerente de compras')
  })

  it('formats a date without moving the day', () => {
    expect(humanizeAttrValue('2026-03-15', 'pt-BR', words)).toBe('15 de mar. de 2026')
  })

  it('formats a timestamp in the locale and leaves plain text alone', () => {
    expect(humanizeAttrValue('2026-03-15T14:30:00Z', 'pt-BR', words)).toMatch(/2026/)
    expect(humanizeAttrValue('Sao Paulo', 'pt-BR', words)).toBe('Sao Paulo')
    expect(humanizeAttrValue(42, 'pt-BR', words)).toBe('42')
    expect(humanizeAttrValue('', 'pt-BR', words)).toBe('—')
    expect(humanizeAttrValue({ a: 1 }, 'pt-BR', words)).toBe('{"a":1}')
  })
})
