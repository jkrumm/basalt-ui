import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings of `StatCell` (and so of `StatGroup`) and the legend of `DataPanel`. Keys carry the
 * area prefix (`cards.`), which the coverage test holds; the brief's `card.*` prefix would fail it.
 * `StatCell` draws its own dense phase arms, so it prints these; `DataPanel` goes through
 * `CardPhase`, which prints its own.
 */
export type CardsMessages = Record<'cards.status', string> &
  Record<'cards.openNamed', (f: Format, name: string) => string>

export const cards = {
  'cards.status': 'Status',
  'cards.openNamed': (_f, name) => `Open ${name}`,
} satisfies Partial<BasaltMessages>
