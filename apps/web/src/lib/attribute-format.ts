// Custom attributes arrive as the keys and values somebody typed or an
// integration sent (`compra_recorrente: false`, `ultimo_pedido: 2026-03-15`).
// The conversation shows them the way a person would write them.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/

// Keys and slugs arrive without accents (`ultimo_pedido`, `endereco`). These
// are the common words that lose one, so they read as a person would write
// them. A word that is not here is left as it came.
const ACCENTED: Record<string, string> = {
  responsavel: 'responsável', cpf: 'CPF',
  ultimo: 'último', ultima: 'última', codigo: 'código', numero: 'número', endereco: 'endereço',
  razao: 'razão', cartao: 'cartão', servico: 'serviço', servicos: 'serviços',
  observacao: 'observação', descricao: 'descrição', regiao: 'região', situacao: 'situação',
  preco: 'preço', producao: 'produção', informacao: 'informação', manutencao: 'manutenção',
  area: 'área', usuario: 'usuário', publico: 'público', credito: 'crédito', debito: 'débito',
  saude: 'saúde', tecnico: 'técnico', orcamento: 'orçamento', distribuicao: 'distribuição',
  mes: 'mês', ferias: 'férias', pais: 'país', funcao: 'função', condicao: 'condição',
}

function accented(word: string): string {
  return ACCENTED[word] ?? word
}

/**
 * The name of a custom attribute. The label registered in its definition
 * wins; without one, `compra_recorrente` and `compraRecorrente` both read
 * "Compra recorrente" and `ultimo_pedido` reads "Último pedido".
 */
export function humanizeAttrKey(key: string, displayName?: string): string {
  if (displayName?.trim()) return displayName

  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
  if (!spaced) return key
  const text = spaced.split(' ').map(accented).join(' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** A lowercase slug (`pessoa_fisica`, `endereco`) that is a stored code, not a sentence. */
function isSlug(value: string): boolean {
  if (/^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(value)) return /[_-]/.test(value) || value in ACCENTED
  // Dots only count when a connective sits between words (`papel.e.celulose`):
  // a domain or a file name (`exemplo.com.br`, `nota.pdf`) is left as it is.
  return /^[a-z0-9]+(?:\.[a-z0-9]+)*$/.test(value) && value.split('.').some((w) => w === 'e' || w === 'de' || w === 'da' || w === 'do')
}

/** Booleans become yes/no, ISO dates become a date in the person's locale. */
export function humanizeAttrValue(
  value: unknown,
  locale: string,
  words: { yes: string; no: string },
): string {
  if (value === null || value === undefined || value === '') return '—'
  if (value === true || value === 'true') return words.yes
  if (value === false || value === 'false') return words.no
  if (typeof value === 'string' && ISO_DATE.test(value)) {
    const d = new Date(value)
    if (!Number.isNaN(d.getTime())) {
      const dateOnly = value.length === 10
      return dateOnly
        ? d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
        : d.toLocaleString(locale, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
    }
  }
  if (typeof value === 'object') return JSON.stringify(value)
  if (typeof value === 'string' && isSlug(value)) return humanizeAttrKey(value)
  return String(value)
}
