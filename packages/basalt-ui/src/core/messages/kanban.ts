import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings of `KanbanCard` and `Board`: the two in-column moves, the move to another column,
 * the names of the card's one menu button, the board's polite "moved" announcement, the empty
 * column's placeholder and the name of a column's or cell's add button.
 */
export type KanbanMessages = Record<'kanban.moveUp' | 'kanban.moveDown' | 'kanban.empty', string> &
  Record<'kanban.moveTo' | 'kanban.addTo', (f: Format, name: string) => string> &
  Record<'kanban.actionFor', (f: Format, action: string, title: string) => string> &
  Record<
    'kanban.moved',
    (f: Format, title: string, column: string, position: number, of: number) => string
  > &
  Record<'kanban.movedTo', (f: Format, title: string, column: string) => string>

export const kanban = {
  'kanban.moveUp': 'Move up',
  'kanban.moveDown': 'Move down',
  'kanban.moveTo': (_f, column) => `Move to ${column}`,
  'kanban.actionFor': (_f, action, title) => `${action}: ${title}`,
  'kanban.moved': (_f, title, column, position, of) =>
    `${title} moved to ${column}, position ${position} of ${of}`,
  'kanban.movedTo': (_f, title, column) => `${title} moved to ${column}`,
  'kanban.empty': 'No cards',
  'kanban.addTo': (_f, place) => `Add to ${place}`,
} satisfies Partial<BasaltMessages>
