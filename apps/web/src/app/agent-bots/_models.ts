import type { AgentBotModel } from '@cosmika/shared'

// The stored value stays the provider id; only the label shown to people
// changes. One table so the list, the form and the editor never disagree.
export const AGENT_MODELS: { value: AgentBotModel; label: string }[] = [
  { value: 'claude-opus-5', label: 'Claude Opus 5' },
  { value: 'claude-sonnet-5', label: 'Claude Sonnet 5' },
  { value: 'claude-opus-4-7', label: 'Claude Opus 4.7' },
  { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
  { value: 'claude-haiku-4-5', label: 'Claude Haiku 4.5' },
  { value: 'gpt-5.6-luna', label: 'GPT 5.6 Luna' },
  { value: 'deepseek/deepseek-v4.1-flash', label: 'DeepSeek V4.1 Flash' },
]

export function modelLabel(model: string): string {
  return AGENT_MODELS.find((m) => m.value === model)?.label ?? model
}

/** Dollar amounts the agent screens show, formatted for the user's locale. */
export function formatUsd(value: number, locale: string, fractionDigits = 2): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

/** Share of the daily limit already spent, 0 to 100. */
export function budgetPercent(cost: number, budget: number): number {
  return Math.min(100, Math.round((cost / Math.max(budget, 0.0001)) * 100))
}
