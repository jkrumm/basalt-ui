import type { Action, MenuEntry } from '../core/action'
import type { Translate } from '../core/messages/use-messages'
import type { common } from '../core/messages/common'
import type { kanban } from '../core/messages/kanban'
import type { KanbanCardProps, Move } from './contract'

/**
 * The standard right-click items a `menu` entry replaces by its `id`: an app that lists its own Open or
 * Copy link (TickTick-style) sees each once, in its own place and wording.
 */
const REPLACES = {
  open: 'std:open',
  'open-in-new-tab': 'std:new-tab',
  'copy-link': 'std:copy-link',
} as const

/** The standard items left once the app's own `menu` entries have taken theirs. */
export function withoutReplaced(
  standard: readonly Action[],
  menu: readonly MenuEntry[] | undefined,
  primaryId?: string,
): Action[] {
  const taken = new Set<string>()
  for (const entry of menu ?? []) {
    if (entry.id === primaryId) continue
    const std = REPLACES[entry.id as keyof typeof REPLACES]
    if (std !== undefined) taken.add(std)
  }
  return standard.filter((item) => !taken.has(item.id))
}

type MoveSpec<C extends string> = Exclude<KanbanCardProps<C>['move'], 'static'>

/**
 * The ordered actions of one card: Move up and Move down where the index allows (none in a
 * `sorted` column), one move per
 * other (enabled) column appending at its `count`, one per other swimlane row (keeping the column) when
 * `move.row` is set (both left out under `moveInMenu: 'app'`, where the app's menu carries them), then the consumer's own `menu` entries, less the
 * one that is the card's `primary` (it has its own button). Every
 * move goes through `onMove` with the same `Move` a drop would produce.
 */
export function kanbanActions<C extends string>(
  id: string,
  move: MoveSpec<C> | 'static',
  menu: readonly MenuEntry[] | undefined,
  t: Translate<typeof kanban & typeof common>,
  primaryId?: string,
  moveInMenu?: 'list' | 'app',
): { moves: Action[]; extras: MenuEntry[] } {
  const moves: Action[] = []
  if (move !== 'static') {
    const { column, index, columns, onMove, sorted, row } = move
    const send = (to: C, at: number): (() => void) => {
      return () => onMove({ id, from: column.id, to, index: at } satisfies Move<C>)
    }
    if (sorted !== true && index > 0)
      moves.push({ id: 'up', label: t('kanban.moveUp'), run: send(column.id, index - 1) })
    if (sorted !== true && index < column.count - 1)
      moves.push({ id: 'down', label: t('kanban.moveDown'), run: send(column.id, index + 1) })
    for (const other of moveInMenu === 'app' ? [] : columns) {
      if (other.id === column.id || other.disabled === true) continue
      moves.push({
        id: `to:${other.id}`,
        label: t('kanban.moveTo', other.label),
        run: send(other.id, other.count),
      })
    }
    for (const other of moveInMenu === 'app' ? [] : (row?.rows ?? [])) {
      if (other.id === row?.id) continue
      moves.push({
        id: `row:${other.id}`,
        label: t('kanban.moveTo', other.label),
        run: () => row?.onMove(other.id),
      })
    }
  }
  const extras = (menu ?? [])
    .filter((a) => a.id !== primaryId)
    .map((a): MenuEntry => ({ ...a, id: `x:${a.id}` }))
  return { moves, extras }
}
