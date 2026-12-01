import type { BasaltMessages } from './index'

/**
 * The screen-reader lead of a `DeltaBadge` (`ui/badge`): the badge draws an arrow and a tint, these
 * words name the direction and the verdict. Each is one whole phrase with its closing colon, so a
 * pack never glues a verdict onto a direction.
 */
export type StatusMessages = Record<
  | 'status.up'
  | 'status.upGood'
  | 'status.upBad'
  | 'status.down'
  | 'status.downGood'
  | 'status.downBad'
  | 'status.noChange',
  string
>

export const status = {
  'status.up': 'Up: ',
  'status.upGood': 'Up, favourable: ',
  'status.upBad': 'Up, unfavourable: ',
  'status.down': 'Down: ',
  'status.downGood': 'Down, favourable: ',
  'status.downBad': 'Down, unfavourable: ',
  'status.noChange': 'No change: ',
} satisfies Partial<BasaltMessages>
