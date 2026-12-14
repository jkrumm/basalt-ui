import type { IconComponent, LinkHref } from '../core/ports'
import type {
  TreeBadge,
  TreeChildren,
  TreeEdit,
  TreeMenuEntry,
  TreePrefs,
  TreeProps,
  TreeTarget,
} from './tree'

/**
 * Hand-authored guard for `tree` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The props are typed over the app's node, so the guard reads them
 * over one stand-in node: a tree without a name, a label that is not a string and a selection mode
 * outside single and multiple fail to type-check.
 */

type Node = { id: string; name: string }

// basalt:guard requires
type CalledTree = {
  label: string
  items: readonly Node[]
  itemLabel: (item: Node) => string
  itemChildren: (item: Node) => TreeChildren<Node>
  loadChildren?: (item: Node) => Promise<readonly Node[]>
  itemHref?: (item: Node) => LinkHref | undefined
  icon?: (item: Node, state: { expanded: boolean; folder: boolean }) => IconComponent | undefined
  badge?: (item: Node) => TreeBadge | undefined
  actions?: (target: TreeTarget<Node>) => readonly TreeMenuEntry<Node>[]
  edit?: TreeEdit<Node>
  selection?: 'single' | 'multiple'
  selected?: readonly string[]
  onSelectedChange?: (ids: readonly string[]) => void
  expanded?: readonly string[]
  onExpandedChange?: (ids: readonly string[]) => void
  active?: string
  onActiveChange?: (id: string) => void
  prefs?: TreePrefs
}

export const requiresTree = (
  c: CalledTree,
): Pick<
  TreeProps<Node>,
  | 'label'
  | 'items'
  | 'itemLabel'
  | 'itemChildren'
  | 'loadChildren'
  | 'itemHref'
  | 'icon'
  | 'badge'
  | 'actions'
  | 'edit'
  | 'selection'
  | 'selected'
  | 'onSelectedChange'
  | 'expanded'
  | 'onExpandedChange'
  | 'active'
  | 'onActiveChange'
  | 'prefs'
> => c

// basalt:guard closed
// @ts-expect-error a tree without an accessible name fails to type-check
export const unnamed: Pick<TreeProps<Node>, 'label' | 'items'> = { items: [] }
type ItemLabel = TreeProps<Node>['itemLabel']
// @ts-expect-error a label is the node's name as a string
export const numbered: ItemLabel = (n: Node) => n.name.length
// @ts-expect-error a selection mode outside single and multiple is a type error
export const many: Pick<TreeProps<Node>, 'selection'> = { selection: 'many' }
type ItemHref = NonNullable<TreeProps<Node>['itemHref']>
// @ts-expect-error a row's page is a LinkHref, not a bare path
export const barePage: ItemHref = () => '/notes'
