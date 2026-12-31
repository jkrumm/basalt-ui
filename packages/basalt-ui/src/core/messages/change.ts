import type { BasaltMessages } from './index'

/** The states of one change, said after its name by `ChangeMark`. */
export type ChangeMessages = Record<
  | 'change.shipped'
  | 'change.working'
  | 'change.ready'
  | 'change.blocked'
  | 'change.stuck'
  | 'change.asks',
  string
>

export const change = {
  'change.shipped': 'shipped',
  'change.working': 'at work',
  'change.ready': 'can start',
  'change.blocked': 'cannot start yet',
  'change.stuck': 'stuck',
  'change.asks': 'asks you',
} satisfies Partial<BasaltMessages>
