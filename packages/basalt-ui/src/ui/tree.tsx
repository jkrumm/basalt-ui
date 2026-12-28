import {
  createTree,
  dragAndDropFeature,
  expandAllFeature,
  hotkeysCoreFeature,
  isOrderedDragTarget,
  keyboardDragAndDropFeature,
  renamingFeature,
  selectionFeature,
  syncDataLoaderFeature,
} from '@headless-tree/core'
import type {
  DragTarget,
  ItemInstance,
  TreeConfig,
  TreeInstance,
  TreeState,
} from '@headless-tree/core'
import { cva } from 'class-variance-authority'
import {
  createElement,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Action } from '../core/action'
import { actionMenuItems } from '../core/action-menu-items'
import { ActionRunScope } from '../core/action-run'
import { writeClipboard } from '../core/clipboard'
import { cn } from '../core/cn'
import { AppLink } from '../core/link'
import { tree as treeMessages } from '../core/messages/tree'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import type { Translate } from '../core/messages/use-messages'
import { useObjectMenu } from '../core/object-menu'
import type { ObjectMenuGroups } from '../core/object-menu'
import { persisted } from '../core/persisted'
import { stopAtPopup } from '../core/popup-events'
import type { Persisted } from '../core/persisted'
import type { IconComponent, LinkHref, StorageLike, Tone } from '../core/ports'
import { bindActions } from '../core/standard-actions'
import {
  TREE_ROOT,
  byLabel,
  foldAccents,
  indexTree,
  isLoadingId,
  pathOf,
  viewOf,
} from '../core/tree-model'
import type { TreeChildren, TreeIndex, TreeView } from '../core/tree-model'
import { CountBadge } from './badge'
import { Status } from './status'
import { Button } from './button'
import { Dialog, DialogContent } from './dialog'
import { Input } from './input'
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from './menu'
import { SwatchPicker } from './swatch-picker'
import type { SwatchToken } from './swatch-picker'
import { Tooltip } from './tooltip'
import { VirtualList } from './virtual-list'

/** Indent per level in px: Obsidian's 12, the guide sits under the parent's chevron. */
const INDENT = 12

/** How many open parents stick to the top of a scrolled tree. */
const STICKY_MAX = 3

/**
 * The `Tree` cva table: the frame (a column the caller bounds in height), and a row: the hover
 * surface, the selected surface with the brand ink, a hidden node at half strength and the one focus
 * ring. No side stripe marks the selected row.
 *
 * @example
 * treeVariants() // the frame's class string
 */
export const treeVariants = cva('flex h-full min-h-0 min-w-0 flex-col')

const ROW = cva(
  'group/row relative flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-ctrl pe-1 text-sm text-foreground outline-none select-none hover:bg-accent focus-ring focus-visible:-outline-offset-2 data-selected:bg-selected data-active:font-medium data-hidden:opacity-50 data-drop:bg-selected data-drop:ring-1 data-drop:ring-brand data-dragging:opacity-40',
  { variants: { compact: { true: 'h-6', false: 'h-ctl' } }, defaultVariants: { compact: false } },
)

/**
 * The range and toggle keys off. An override replaces the preset whole, so each keeps its key: the
 * engine reads every `hotkey` on every press and throws on a missing one.
 */
const singleSelectionHotkeys = Object.fromEntries(
  Object.entries(selectionFeature.hotkeys ?? {}).map(([name, preset]) => [
    name,
    { ...preset, isEnabled: () => false },
  ]),
)

/** The link of a row that has a page (`itemHref`). */
const ROW_LINK = '[data-tree="name"] > a'

/** A click the browser answers itself: a new tab, a new window or a download. */
const opensElsewhere = (e: MouseEvent): boolean => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const treeParts = ['tree'] as const

// ---- Types --------------------------------------------------------------------------------------

/** The node or nodes an action runs on: the one hit, every selected one when it is among them, and its path from the root. */
export type TreeTarget<T> = { item: T; items: readonly T[]; path: readonly T[] }

/** A row's badge: a count, or a word in a tone (a status letter, a state). */
export type TreeBadge =
  /** A count; `label` says what it counts (`34 changed files`): the chip's title and accessible name. */
  | { count: number; attention?: boolean; label?: string }
  /** A state: a toned dot and the word, as a table's status column draws it. */
  | { label: string; tone: Tone }

/** A finished move: the nodes, the new parent (`null` for the top level) and their index in it. */
export type TreeMove = { ids: readonly string[]; parent: string | null; index: number }

/**
 * What the app lets the user change. Each handler present switches on its default action and its
 * key: `rename` F2, `remove` Delete, `move` pointer drag and Move to... (keyboard). `create` may
 * return the new node's id: the tree opens its parent and starts renaming it.
 *
 * After an edit inside a `'load'` folder the tree calls `loadChildren` for it again. A handler that
 * writes asynchronously returns its promise, so the fetch waits for the write; anything else is
 * fetched again at once.
 */
export type TreeEdit<T> = {
  rename?: ((item: T, name: string) => unknown) | undefined
  create?:
    | ((input: {
        parent: T | null
        kind: 'file' | 'folder'
      }) => string | void | Promise<string | void>)
    | undefined
  duplicate?: ((items: readonly T[]) => unknown) | undefined
  remove?: ((items: readonly T[]) => unknown) | undefined
  move?: ((move: TreeMove) => unknown) | undefined
}

/** The built-in menu entries, in their default order; `separator` splits groups. */
export const TREE_DEFAULTS = [
  'new-file',
  'new-folder',
  'separator',
  'rename',
  'duplicate',
  'move',
  'delete',
  'separator',
  'copy-path',
  'reveal',
  'separator',
  'expand-below',
  'collapse-below',
  'separator',
  'favorite',
  'hide',
  'customize',
] as const

export type TreeDefault = (typeof TREE_DEFAULTS)[number]

/** One entry of a node's menu: an app action, a built-in by name, or `separator`. */
export type TreeMenuEntry<T> = Action<TreeTarget<T>> | TreeDefault

/** The colors a node can wear: named tokens, so a color follows the scheme. */
export const TREE_COLORS = [
  'brand',
  'good',
  'warn',
  'bad',
  'info',
  'chart-3',
  'chart-4',
  'neutral',
] as const

export type TreeColor = (typeof TREE_COLORS)[number]

/** A tree's remembered state: what the user pinned, hid, recolored, the sort and the open folders. */
export type TreePrefsState = {
  readonly favorites: readonly string[]
  readonly hidden: readonly string[]
  readonly showHidden: boolean
  /** Node id to a key of the tree's `icons`. */
  readonly icons: Readonly<Record<string, string>>
  readonly colors: Readonly<Record<string, TreeColor>>
  /** `manual`, `name`, `name-desc` or a key of the tree's `sorts`. */
  readonly sort: string
  /** `null` until the user opens or closes a folder: `defaultExpanded` holds until then. */
  readonly expanded: readonly string[] | null
}

/** A tree's state on the store port: `treePrefs(key, { storage })`. */
export type TreePrefs = Persisted<TreePrefsState>

const EMPTY_PREFS: TreePrefsState = {
  favorites: [],
  hidden: [],
  showHidden: false,
  icons: {},
  colors: {},
  sort: 'manual',
  expanded: null,
}

/**
 * One tree's remembered state, kept on the `StorageLike` port: the device's `localStorage` by
 * default, or the app's own backend (an account) through `storage`. Favorites, hidden nodes, a
 * custom icon and color per node, the sort and the open folders survive a reload. Call it once per
 * tree at module level, like `persisted`; the key is stored as `basalt:tree:<key>`.
 *
 * @example
 * const filePrefs = treePrefs('files')
 * <Tree prefs={filePrefs} ... />
 */
export function treePrefs(key: string, options: { storage?: StorageLike } = {}): TreePrefs {
  return persisted<TreePrefsState>(`tree:${key}`, {
    version: 1,
    initial: EMPTY_PREFS,
    ...(options.storage !== undefined && { storage: options.storage }),
  })
}

export type TreeSort<T> = { label: string; compare: (a: T, b: T) => number }

export type TreeProps<T extends { id: string }> = {
  /** The tree's accessible name and the header's title. */
  label: string
  /** The whole text behind a shortened `label` (a full path): a tooltip on the header title on hover and keyboard focus, never on touch. Needs the header. */
  labelTooltip?: string | undefined
  /** The top-level nodes, in order. Their type is the tree's: every callback gets your node back. */
  items: readonly T[]
  /** The node's name: its row, rename, typeahead, the filter and its accessible name. */
  itemLabel: (item: T) => string
  /** A folder's children, `'load'` for children `loadChildren` fetches on first open, `undefined` for a leaf. Read with `items`: a new array of nodes is new data. */
  itemChildren: (item: T) => TreeChildren<NoInfer<T>>
  /** Fetches a `'load'` folder's children the first time it opens (a loading row shows meanwhile) and again after an edit inside it (the old list shows meanwhile). */
  loadChildren?: ((item: T) => Promise<readonly NoInfer<T>[]>) | undefined
  /** A node's own page: its row is a link through the installed `LinkComponent`, so Cmd or middle click opens a new tab, Enter follows it and only the chevron and the arrows open such a folder. With no router, a path from data is `inAppHref(path)`. */
  itemHref?: ((item: T) => LinkHref | undefined) | undefined
  /** What Copy path writes; defaults to the labels from the root, joined by `/`. */
  itemPath?: ((item: T) => string) | undefined
  /** A seam (counted in the record): the row's glyph; the default is a folder or a file. */
  icon?:
    | ((item: T, state: { expanded: boolean; folder: boolean }) => IconComponent | undefined)
    | undefined
  /** A seam (counted in the record): a count or a toned word at the row's end. */
  badge?: ((item: T) => TreeBadge | undefined) | undefined
  /** A seam (counted in the record): content before the row's menu button, Blueprint's `secondaryLabel`. */
  trailing?: ((item: T) => ReactNode) | undefined
  /** The node's menu, in order: your actions and the built-ins by name (`[...TREE_DEFAULTS, archive]`). Default `TREE_DEFAULTS`; a built-in the tree cannot do here is left out, and a node with no entry left draws no "..." button. Read for each drawn row. */
  actions?: ((target: TreeTarget<T>) => readonly TreeMenuEntry<T>[]) | undefined
  edit?: TreeEdit<T> | undefined
  /** `multiple` adds Ctrl or Cmd click, Shift click and Shift with the arrows. */
  selection?: 'single' | 'multiple' | undefined
  selected?: readonly string[] | undefined
  defaultSelected?: readonly string[] | undefined
  onSelectedChange?: ((ids: readonly string[]) => void) | undefined
  expanded?: readonly string[] | undefined
  defaultExpanded?: readonly string[] | undefined
  onExpandedChange?: ((ids: readonly string[]) => void) | undefined
  /** The open node (the record beside the tree): Enter or a click makes it active, its row is scrolled into view when this changes and holds the Tab stop until a row is focused; a closed folder stays closed. */
  active?: string | undefined
  onActiveChange?: ((id: string) => void) | undefined
  /** Remembered state from `treePrefs`; without it nothing survives a reload and Favorite, Hide and Icon and color are off. */
  prefs?: TreePrefs | undefined
  /** The glyphs Icon and color offers, by key. */
  icons?: Readonly<Record<string, IconComponent>> | undefined
  /** Orders the header's Sort offers beside As arranged and by name. */
  sorts?: Readonly<Record<string, TreeSort<T>>> | undefined
  /** The header row: title, New, Collapse all, Sort, Filter, Reveal. Default `true`. */
  header?: boolean | undefined
  /** 24 px rows, Blueprint's compact mode; the default follows the density. */
  compact?: boolean | undefined
  /** Shown while the tree has no row to draw, in place of the message key `tree.empty`: a line that says how to add the first node, with a button if it helps. A filter that matches nothing keeps its own line. */
  empty?: ReactNode
  /** Layout only: the bound that makes it scroll (`h-96`, `flex-1`). */
  className?: string | undefined
}

// ---- Engine adapter -------------------------------------------------------------------------------

type Node<T> = T | undefined
type Engine<T> = TreeInstance<Node<T>>
type Item<T> = ItemInstance<Node<T>>

/**
 * The engine behind React state: created once, its config set each render, its state in React. Not
 * memoized (`use no memo`): the instance is one object whose methods read state, so a compiler cache
 * keyed on it would freeze focus and rename (the spike in the Spec).
 */
function useEngine<T>(config: TreeConfig<Node<T>>): Engine<T> {
  'use no memo'
  const [engine] = useState(() => createTree<Node<T>>(config))
  const [state, setState] = useState<Partial<TreeState<Node<T>>>>(() => engine.getState())
  useEffect(() => {
    engine.setMounted(true)
    engine.rebuildTree()
    return () => engine.setMounted(false)
  }, [engine])
  engine.setConfig((prev) => ({
    ...prev,
    ...config,
    state: { ...state, ...config.state },
    setState: (next) => setState(next),
  }))
  return engine
}

const apply = <V,>(updater: V | ((old: V) => V), old: V): V =>
  typeof updater === 'function' ? (updater as (old: V) => V)(old) : updater

const NONE: readonly string[] = []

const NOOP_SUBSCRIBE = (): (() => void) => () => undefined

/** The prefs value, or a local copy when the tree has no store; the server and hydration read the empty state. */
function usePrefs(
  prefs: TreePrefs | undefined,
): [TreePrefsState, (next: (old: TreePrefsState) => TreePrefsState) => void] {
  const [local, setLocal] = useState(EMPTY_PREFS)
  const stored = useSyncExternalStore(
    prefs?.subscribe ?? NOOP_SUBSCRIBE,
    () => prefs?.get() ?? EMPTY_PREFS,
    () => EMPTY_PREFS,
  )
  if (prefs === undefined) return [local, setLocal]
  return [stored, (next) => prefs.set(next)]
}

const toggle = (list: readonly string[], id: string): string[] =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id]

const union = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])]

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null | undefined)?.then === 'function'

const without = (set: ReadonlySet<string>, id: string): ReadonlySet<string> => {
  const next = new Set(set)
  next.delete(id)
  return next
}

const COLOR_INK: Record<TreeColor, string> = {
  brand: 'text-brand',
  good: 'text-good',
  warn: 'text-warn',
  bad: 'text-bad',
  info: 'text-info',
  // oxlint-disable-next-line basalt/status-fill-as-text -- the ink of a glyph the reader colored, never text; no basalt-ui gap
  'chart-3': 'text-chart-3',
  // oxlint-disable-next-line basalt/status-fill-as-text -- the ink of a glyph the reader colored, never text; no basalt-ui gap
  'chart-4': 'text-chart-4',
  neutral: 'text-muted-foreground',
}

// ---- The component --------------------------------------------------------------------------------

/**
 * A tree of the app's own nodes: files and folders, an outline, records in groups. Windowed (10,000
 * nodes keep about 40 rows in the DOM), keyboard as the ARIA tree pattern (arrows, Home, End,
 * typeahead that folds accents, Enter, F2, Delete, Shift+F10; in single selection Enter and Space
 * also flip a folder with no page), single or multiple selection, an active node, rename in
 * place, drag and keyboard move, a filter that opens the parents of a match, and sticky parent rows
 * while a folder scrolls. Every node opens one menu (right click, long press, Shift+F10, the "..."
 * button) of your actions and the built-ins. With `itemHref` a row is a real link to its page. With `prefs` the user pins favorites above the tree,
 * hides nodes, picks an icon and a color per node and the tree remembers its sort and open folders.
 *
 * @useWhen nesting the user walks and edits: files and folders, an outline, records in groups of unknown depth
 * @neverWhen records compared by columns (use DataTable, grouped), or the app's own sections (use the rail)
 * @instead DataTable, AppShell
 *
 * @example
 * <Tree label="Files" items={roots} itemLabel={(f) => f.name} itemChildren={(f) => f.children}
 *   active={open} onActiveChange={setOpen} prefs={filePrefs} edit={{ rename, move }} />
 */
export function Tree<T extends { id: string }>(props: TreeProps<T>): ReactElement {
  'use no memo'
  const {
    label,
    labelTooltip,
    items,
    itemLabel,
    itemChildren,
    loadChildren,
    itemHref,
    itemPath,
    icon,
    badge,
    trailing,
    actions,
    edit,
    selection = 'single',
    selected,
    defaultSelected,
    onSelectedChange,
    expanded,
    defaultExpanded,
    onExpandedChange,
    active,
    onActiveChange,
    prefs,
    icons,
    sorts,
    header = true,
    compact = false,
    empty,
    className,
  } = props
  const t = useMessages(treeMessages, common)
  const [pref, setPref] = usePrefs(prefs)
  const [loaded, setLoaded] = useState<ReadonlyMap<string, readonly T[]>>(() => new Map())
  const [loading, setLoading] = useState<ReadonlySet<string>>(() => new Set())
  const [query, setQuery] = useState('')
  const [filterExpanded, setFilterExpanded] = useState<readonly string[] | null>(null)
  const [ownExpanded, setOwnExpanded] = useState<readonly string[]>(defaultExpanded ?? [])
  const [ownSelected, setOwnSelected] = useState<readonly string[]>(defaultSelected ?? [])
  const [said, setSaid] = useState('')
  const [customizing, setCustomizing] = useState<string | null>(null)
  const [rowHeight, setRowHeight] = useState(compact ? 24 : 28)
  // An object per request, so naming the same id again renames again; the ref marks the one consumed.
  const [pendingRename, setPendingRename] = useState<{ id: string } | null>(null)
  const renamedRequest = useRef<{ id: string } | null>(null)
  // The row the user focused, `null` until then.
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const revealed = useRef<string | undefined>(undefined)
  const revealedInNavigation = useRef(false)
  const failed = useRef(new Set<string>())
  // The latest fetch of each folder: an answer to an older one is dropped.
  const fetches = useRef(new Map<string, number>())
  // Folders whose fetch after an edit failed: they keep the old list until they close.
  const stale = useRef(new Set<string>())
  // Folders an edit changed, fetched again in the render after it, with that render's loader.
  const [edited, setEdited] = useState<{ ids: readonly string[] } | null>(null)
  const refetched = useRef<{ ids: readonly string[] } | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  // The tree listens for keys natively on its frame, so a row's menu is drawn beside the frame.
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  const probe = useRef<HTMLDivElement>(null)

  // oxlint-disable-next-line react-hooks/exhaustive-deps -- the accessors are read with the nodes they describe: a new inline function is not new data
  const index = useMemo(() => indexTree(items, itemChildren, loaded), [items, loaded])
  const compare = sortOf(pref.sort, itemLabel, sorts)
  const hidden = useMemo(() => new Set(pref.hidden), [pref.hidden])
  const view = useMemo(
    () =>
      viewOf(index, {
        label: itemLabel,
        hidden,
        showHidden: pref.showHidden,
        query,
        compare,
        loading,
      }),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `itemLabel` and `compare` follow `index` and `pref.sort`
    [index, hidden, pref.showHidden, query, pref.sort, loading],
  )
  const filtering = view.matches !== null

  const baseExpanded =
    expanded ?? (prefs === undefined ? ownExpanded : (pref.expanded ?? defaultExpanded ?? NONE))
  const shownExpanded = filtering ? filterExpanded : null
  // The engine rebuilds on every new expanded array, so it gets one per change, never one per render.
  const engineExpanded = useMemo(
    () =>
      filtering ? [...(shownExpanded ?? union(baseExpanded, view.opened))] : [...baseExpanded],
    [filtering, shownExpanded, baseExpanded, view.opened],
  )
  const selectedIds = selected ?? ownSelected
  const engineSelected = useMemo(() => [...selectedIds], [selectedIds])

  const setBaseExpanded = (next: readonly string[]): void => {
    onExpandedChange?.(next)
    if (expanded !== undefined) return
    if (prefs === undefined) setOwnExpanded(next)
    else setPref((old) => ({ ...old, expanded: next }))
  }
  // What is open now, for a handler that awaited: its own render's list is the one from before.
  const latestExpanded = useRef(baseExpanded)
  useLayoutEffect(() => {
    latestExpanded.current = baseExpanded
  })
  const setExpanded = (next: readonly string[]): void => {
    if (filtering) setFilterExpanded(next)
    else setBaseExpanded(next)
  }
  const setSelected = (next: readonly string[]): void => {
    const prev = engineSelected
    const one = next.filter((id) => !prev.includes(id)).at(-1) ?? next.at(-1)
    const value = selection === 'single' ? (one === undefined ? [] : [one]) : next
    onSelectedChange?.(value)
    if (selected === undefined) setOwnSelected(value)
  }

  const node = (id: string): T | undefined => index.byId.get(id)
  const nameOf = (id: string): string => {
    const found = node(id)
    return found === undefined ? '' : itemLabel(found)
  }
  const isFolder = (id: string): boolean => index.kids.has(id) || index.lazy.has(id)
  const manual = pref.sort === 'manual' && !filtering

  /** Enter and Space flip a folder with no page of its own, as a click does; single selection only. */
  const toggleByKey = (item: Item<T>): void => {
    if (selection !== 'single' || !item.isFolder()) return
    const found = node(item.getId())
    if (found === undefined || itemHref?.(found) !== undefined) return
    if (item.isExpanded()) item.collapse()
    else item.expand()
  }

  const parentsOf = (nodes: readonly T[]): (string | undefined)[] =>
    nodes.map((x) => index.parent.get(x.id))

  /**
   * Marks the `'load'` folders that hold `folders` (each one itself, or the nearest one above it)
   * to be fetched again once the app's handler is done: at once, or when its promise settles.
   */
  function refetchAfter(
    folders: readonly (string | undefined)[],
    done: unknown,
  ): Promise<void> | undefined {
    const owners = folders.flatMap((folder) => {
      if (folder === undefined) return []
      const owner = pathOf(index, folder).findLast((id) => {
        const found = node(id)
        return found !== undefined && itemChildren(found) === 'load'
      })
      return owner === undefined ? [] : [owner]
    })
    const mark = (): void => {
      if (owners.length === 0) return
      // Edits of one batch gather until the effect has read them.
      setEdited((old) => ({
        ids: union(old === null || old === refetched.current ? NONE : old.ids, owners),
      }))
    }
    if (!isThenable(done)) {
      mark()
      return undefined
    }
    return Promise.resolve(done)
      .finally(mark)
      .then(() => undefined)
  }

  const remove = (nodes: readonly T[]): Promise<void> | undefined =>
    refetchAfter(parentsOf(nodes), edit?.remove?.(nodes))

  const engine = useEngine<T>({
    rootItemId: TREE_ROOT,
    getItemName: (item) => nameOf(item.getId()),
    isItemFolder: (item) => isFolder(item.getId()),
    dataLoader: { getItem: (id) => index.byId.get(id), getChildren: (id) => [...view.kids(id)] },
    state: { expandedItems: engineExpanded, selectedItems: engineSelected, focusedItem: focusedId },
    setFocusedItem: setFocusedId,
    setExpandedItems: (u) => setExpanded(apply(u, engineExpanded)),
    setSelectedItems: (u) => setSelected(apply(u, engineSelected)),
    onPrimaryAction: (item) => {
      if (!isLoadingId(item.getId())) onActiveChange?.(item.getId())
    },
    indent: INDENT,
    canReorder: manual,
    canDrag: (dragged) => edit?.move !== undefined && dragged.every((d) => !isLoadingId(d.getId())),
    canDrop: (_dragged, target) => !isLoadingId(target.item.getId()),
    onDrop: (dragged, target) => drop(dragged, target),
    openOnDropDelay: 600,
    canRename: (item) => edit?.rename !== undefined && !isLoadingId(item.getId()),
    onRename: (item, value) => {
      const name = value.trim()
      const found = node(item.getId())
      if (edit?.rename && found !== undefined && name !== '' && name !== itemLabel(found))
        void refetchAfter(parentsOf([found]), edit.rename(found, name))
    },
    hotkeys: {
      ...(selection === 'single' && singleSelectionHotkeys),
      // Enter opens the focused node (the active one), Space selects it: the ARIA tree pattern. In
      // single selection both also flip a folder with no page.
      customActivate: {
        hotkey: 'Enter',
        preventDefault: true,
        isEnabled: (tree) => !tree.isRenamingItem() && !tree.getState().dnd,
        handler: (_event, tree) => {
          const item = tree.getFocusedItem()
          if (isLoadingId(item.getId())) return
          // A link row's Enter follows the link: the click selects and opens the row.
          const link = item.getElement()?.querySelector<HTMLAnchorElement>(ROW_LINK)
          if (link) {
            link.click()
            return
          }
          setSelected(selection === 'single' ? [item.getId()] : engineSelected)
          item.primaryAction()
          toggleByKey(item)
        },
      },
      customSelect: {
        hotkey: 'space',
        preventDefault: true,
        isEnabled: (tree) => !tree.isRenamingItem() && !tree.getState().dnd,
        handler: (_event, tree) => {
          const item = tree.getFocusedItem()
          const id = item.getId()
          if (isLoadingId(id)) return
          if (selection === 'single') {
            setSelected([id])
            toggleByKey(item)
          } else
            setSelected(
              engineSelected.includes(id)
                ? engineSelected.filter((x) => x !== id)
                : [...engineSelected, id],
            )
        },
      },
      customRemove: {
        hotkey: 'Delete',
        isEnabled: () => edit?.remove !== undefined,
        handler: () => {
          const target = targetOf(engine.getFocusedItem().getId())
          if (target !== null) void remove(target.items)
        },
      },
    },
    features: [
      syncDataLoaderFeature,
      selectionFeature,
      hotkeysCoreFeature,
      dragAndDropFeature,
      keyboardDragAndDropFeature,
      renamingFeature,
      expandAllFeature,
    ],
  })

  // A change of nodes, filter, hidden set or sort is a new view: the engine walks it on the next read.
  const [walked, setWalked] = useState<TreeView | null>(null)
  if (walked !== view) {
    setWalked(view)
    engine.scheduleRebuildTree()
  }
  const rows = engine.getItems()
  // Until a row is focused the active one stands in: it takes the Tab stop and the keys start there.
  const activeIndex = active === undefined ? -1 : rows.findIndex((row) => row.getId() === active)
  const standsIn = focusedId === null && activeIndex >= 0
  if (standsIn)
    engine.setConfig((prev) => ({ ...prev, state: { ...prev.state, focusedItem: active ?? null } }))

  function drop(dragged: readonly Item<T>[], target: DragTarget<Node<T>>): void {
    const parentId = target.item.getId()
    const parent = parentId === TREE_ROOT ? null : parentId
    const all = index.kids.get(parentId) ?? []
    // The engine counts the siblings the view shows; hidden ones and the loading row are not the app's order.
    const shown = view.kids(parentId).filter((id) => !isLoadingId(id))
    const before = isOrderedDragTarget(target) ? shown[target.insertionIndex] : undefined
    const at = before === undefined ? all.length : Math.max(0, all.indexOf(before))
    const ids = dragged.map((d) => d.getId())
    const sources = ids.map((id) => index.parent.get(id))
    void refetchAfter([...sources, parentId], edit?.move?.({ ids, parent, index: at }))
    setSaid(t('tree.moved', ids.map(nameOf).join(', '), parent === null ? label : nameOf(parent)))
  }

  function targetOf(id: string): TreeTarget<T> | null {
    const item = node(id)
    if (item === undefined) return null
    const chosen = engineSelected.includes(id) ? engineSelected : [id]
    const nodes = chosen.flatMap((x) => {
      const found = node(x)
      return found === undefined ? [] : [found]
    })
    const path = pathOf(index, id).flatMap((x) => {
      const found = node(x)
      return found === undefined ? [] : [found]
    })
    return { item, items: nodes, path }
  }

  /** Asks `loadChildren` for a folder; a folder that holds a list shows it until the answer. */
  const fetchKids = (id: string, item: T): void => {
    if (loadChildren === undefined) return
    const ticket = (fetches.current.get(id) ?? 0) + 1
    fetches.current.set(id, ticket)
    const latest = (): boolean => fetches.current.get(id) === ticket
    void loadChildren(item).then(
      (kids) => {
        if (!latest()) return
        stale.current.delete(id)
        setLoaded((old) => new Map(old).set(id, kids))
        setLoading((old) => without(old, id))
      },
      (error: unknown) => {
        if (!latest()) return
        if (loaded.has(id)) stale.current.add(id)
        else failed.current.add(id)
        // A node `create` named did not arrive: a later fetch must not open its rename box.
        setPendingRename(null)
        console.error(`basalt-ui: the children of "${id}" did not load.`, error)
        setLoading((old) => without(old, id))
      },
    )
  }

  // After an edit: a folder that holds a list or is being fetched is asked again, and one that
  // failed is forgotten, so the effect below retries it.
  useEffect(() => {
    if (edited === null || refetched.current === edited) return
    refetched.current = edited
    for (const id of edited.ids) {
      failed.current.delete(id)
      const item = index.byId.get(id)
      if (item !== undefined && (loaded.has(id) || loading.has(id))) fetchKids(id, item)
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- follows an edit alone; the rest is read as it is then
  }, [edited])

  // A 'load' folder fetches its children the first time it opens. A failed fetch is not retried
  // until the folder is closed and opened again, so a rejecting loader never loops.
  useEffect(() => {
    if (loadChildren === undefined) return
    const open = new Set(engineExpanded)
    for (const id of failed.current) if (!open.has(id)) failed.current.delete(id)
    for (const id of stale.current) {
      if (open.has(id)) continue
      stale.current.delete(id)
      setLoaded((old) => {
        const next = new Map(old)
        next.delete(id)
        return next
      })
    }
    for (const id of engineExpanded) {
      const item = index.byId.get(id)
      if (item === undefined || !index.lazy.has(id) || loading.has(id) || failed.current.has(id))
        continue
      setLoading((old) => new Set(old).add(id))
      fetchKids(id, item)
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `fetchKids` follows `loadChildren`
  }, [engineExpanded, index, loading, loadChildren, edited])

  // A node `create` named starts renaming once both have happened: the id is set after `create`
  // resolves, which can be before or after its node reaches `items`.
  useEffect(() => {
    if (pendingRename === null || renamedRequest.current === pendingRename) return
    if (!index.byId.has(pendingRename.id)) return
    renamedRequest.current = pendingRename
    const item = engine.getItemInstance(pendingRename.id)
    item.setFocused()
    item.startRenaming()
  }, [index, engine, pendingRename])

  // Rows follow the density: measured once and on every resize of a probe row.
  useLayoutEffect(() => {
    const element = probe.current
    if (element === null) return
    const measure = (): void => {
      const height = element.getBoundingClientRect().height
      if (height > 0) setRowHeight(height)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [compact])

  // Scrolls the active row into view, in the tree's own scroller and in the host's.
  const showActive = (): boolean => {
    const row = frame.current?.querySelector<HTMLElement>('[data-tree="item"][data-active]')
    const scroller = row?.closest('[data-slot="virtual-list"]')
    if (!row || !scroller) return false
    // A tree that scrolls itself covers its top rows with the open parents.
    const covered = Math.min(rows[activeIndex]?.getItemMeta().level ?? 0, STICKY_MAX)
    if (scroller.scrollHeight > scroller.clientHeight)
      row.style.scrollMarginTop = `${covered * rowHeight}px`
    row.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    row.style.scrollMarginTop = ''
    return true
  }

  // A new `active` is revealed once, as soon as it has a row.
  useEffect(() => {
    if (active === undefined) revealed.current = undefined
    if (active === undefined || revealed.current === active || activeIndex < 0) return
    if (!showActive()) return
    revealed.current = active
    revealedInNavigation.current = true
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- a reveal follows `active` and its row appearing, never a density or a data change
  }, [active, activeIndex])

  // A router restores its scrollers after the new page rendered, on top of a reveal made while it
  // loaded: `AppShell` says when, and the row this navigation revealed is revealed again.
  const showAgain = useRef(showActive)
  useEffect(() => {
    showAgain.current = showActive
  })
  useEffect(() => {
    const start = (): void => {
      revealedInNavigation.current = false
    }
    const rendered = (): void => {
      if (revealedInNavigation.current) showAgain.current()
    }
    document.addEventListener('basalt:navigation-start', start)
    document.addEventListener('basalt:navigation-rendered', rendered)
    return () => {
      document.removeEventListener('basalt:navigation-start', start)
      document.removeEventListener('basalt:navigation-rendered', rendered)
    }
  }, [])

  const reveal = (id: string): void => {
    setQuery('')
    setFilterExpanded(null)
    const ancestors = pathOf(index, id).slice(0, -1)
    setBaseExpanded(union(baseExpanded, ancestors))
    setSelected([id])
    const item = engine.getItemInstance(id)
    item.setFocused()
    engine.updateDomFocus()
  }

  /** New file or folder beside `at` (inside it when it is a folder, at the top without one); the parent opens. */
  const startCreate = async (at: T | null, kind: 'file' | 'folder'): Promise<void> => {
    const parent =
      at === null ? null : isFolder(at.id) ? at : (node(index.parent.get(at.id) ?? '') ?? null)
    // A new node matches no filter yet: the filter clears so its row, and its rename box, show.
    if (filtering) {
      setQuery('')
      setFilterExpanded(null)
    }
    const made = edit?.create?.({ parent, kind })
    await refetchAfter([parent?.id], made)
    const id = await made
    // The whole path opens: under a filter the parent's own parents may be closed in the base view.
    if (parent !== null) {
      setBaseExpanded(union(latestExpanded.current, pathOf(index, parent.id)))
    }
    if (typeof id === 'string') setPendingRename({ id })
  }

  const builtIn = (
    name: Exclude<TreeDefault, 'separator'>,
    target: TreeTarget<T>,
  ): Action<TreeTarget<T>> | null => {
    const id = target.item.id
    const folder = isFolder(id)
    const one = target.items.length === 1
    switch (name) {
      case 'new-file':
      case 'new-folder':
        if (edit?.create === undefined) return null
        return {
          id: `tree:${name}`,
          label: t(name === 'new-file' ? 'tree.newFile' : 'tree.newFolder'),
          run: (tg) => startCreate(tg.item, name === 'new-file' ? 'file' : 'folder'),
        }
      case 'rename':
        if (edit?.rename === undefined || !one) return null
        return {
          id: 'tree:rename',
          label: t('common.rename'),
          chord: 'F2',
          run: () => {
            const item = engine.getItemInstance(id)
            item.setFocused()
            item.startRenaming()
          },
        }
      case 'duplicate':
        if (edit?.duplicate === undefined) return null
        return {
          id: 'tree:duplicate',
          label: t('common.duplicate'),
          run: (tg) => refetchAfter(parentsOf(tg.items), edit.duplicate?.(tg.items)),
        }
      case 'move':
        if (edit?.move === undefined) return null
        return {
          id: 'tree:move',
          label: t('tree.move'),
          run: (tg) => {
            engine.startKeyboardDrag(tg.items.map((x) => engine.getItemInstance(x.id)))
            setSaid(t('tree.moveHint'))
          },
        }
      case 'delete':
        if (edit?.remove === undefined) return null
        return {
          id: 'tree:delete',
          label: t('common.delete'),
          chord: 'Delete',
          destructive: true,
          run: (tg) => remove(tg.items),
        }
      case 'copy-path':
        return {
          id: 'tree:copy-path',
          label: t('tree.copyPath'),
          run: (tg) => void writeClipboard(itemPath?.(tg.item) ?? tg.path.map(itemLabel).join('/')),
        }
      case 'reveal':
        if (!filtering || !one) return null
        return { id: 'tree:reveal', label: t('tree.reveal'), run: () => reveal(id) }
      case 'expand-below':
        if (!folder) return null
        return {
          id: 'tree:expand-below',
          label: t('tree.expandBelow'),
          run: () => void engine.getItemInstance(id).expandAll(),
        }
      case 'collapse-below':
        if (!folder) return null
        return {
          id: 'tree:collapse-below',
          label: t('tree.collapseBelow'),
          run: () => engine.getItemInstance(id).collapseAll(),
        }
      case 'favorite':
        if (prefs === undefined || !one) return null
        return {
          id: 'tree:favorite',
          label: t(pref.favorites.includes(id) ? 'common.removeFavorite' : 'common.addFavorite'),
          run: () => setPref((old) => ({ ...old, favorites: toggle(old.favorites, id) })),
        }
      case 'hide':
        if (prefs === undefined) return null
        return {
          id: 'tree:hide',
          label: t(target.items.every((x) => hidden.has(x.id)) ? 'tree.unhide' : 'common.hide'),
          run: (tg) =>
            setPref((old) => {
              const ids = tg.items.map((x) => x.id)
              const all = ids.every((x) => old.hidden.includes(x))
              return {
                ...old,
                hidden: all ? old.hidden.filter((x) => !ids.includes(x)) : union(old.hidden, ids),
              }
            }),
        }
      case 'customize':
        if (prefs === undefined || !one) return null
        return { id: 'tree:customize', label: t('tree.customize'), run: () => setCustomizing(id) }
    }
  }

  /** The menu of node `id`, in groups: read when a menu opens. */
  const groupsOf = (id: string): ObjectMenuGroups => {
    const target = targetOf(id)
    if (target === null) return []
    const entries = actions?.(target) ?? TREE_DEFAULTS
    const groups: Action[][] = [[]]
    for (const entry of entries) {
      if (entry === 'separator') {
        groups.push([])
        continue
      }
      const action = typeof entry === 'string' ? builtIn(entry, target) : entry
      if (action !== null) groups.at(-1)?.push(...bindActions([action], target))
    }
    return groups.filter((group) => group.length > 0)
  }

  // Typeahead: printable keys gather for half a second and focus the next row whose name starts with them.
  const typed = useRef({ text: '', at: 0 })
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.target instanceof HTMLInputElement) return
    if (
      event.key.length !== 1 ||
      event.key === ' ' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return
    const now = event.timeStamp
    const buffer = now - typed.current.at < 500 ? typed.current.text + event.key : event.key
    typed.current = { text: buffer, at: now }
    const needle = foldAccents(buffer)
    if (needle === '') return
    const focused = engine.getFocusedItem().getItemMeta().index
    const order = [
      ...rows.slice(focused + (buffer.length === 1 ? 1 : 0)),
      ...rows.slice(0, focused + 1),
    ]
    const hit = order.find((row) => foldAccents(row.getItemName()).startsWith(needle))
    if (hit === undefined) return
    event.preventDefault()
    hit.setFocused()
    engine.updateDomFocus()
  }

  const focusedIndex = rows.length === 0 ? -1 : engine.getFocusedItem().getItemMeta().index
  const containerProps = engine.getContainerProps(label)
  const dropLine = engine.getDragLineData()
  const favorites = prefs === undefined ? [] : pref.favorites.filter((id) => index.byId.has(id))

  const ctx: RowContext<T> = {
    t,
    node,
    itemLabel,
    itemHref,
    icon,
    badge,
    trailing,
    icons,
    pref,
    hidden,
    active,
    onRowFocus: active === undefined ? undefined : (id) => setFocusedId((current) => current ?? id),
    compact,
    groupsOf,
    // The defaults always hold Copy path, so only an app's own list is read per drawn row.
    hasMenu: (id) => actions === undefined || groupsOf(id).length > 0,
    matches: view.matches,
    popupHost,
  }

  return (
    <div ref={setPopupHost} data-slot="tree" className={cn(treeVariants(), className)}>
      {header && (
        <TreeHeader
          label={label}
          labelTooltip={labelTooltip}
          t={t}
          creates={edit?.create !== undefined}
          onCreate={(kind) => {
            const at = active ?? engineSelected[0]
            void startCreate(at === undefined ? null : (node(at) ?? null), kind)
          }}
          onCollapseAll={() => setExpanded([])}
          sort={pref.sort}
          sorts={sorts}
          onSort={(sort) => setPref((old) => ({ ...old, sort }))}
          showHidden={pref.showHidden}
          canHide={prefs !== undefined}
          onShowHidden={(showHidden) => setPref((old) => ({ ...old, showHidden }))}
          query={query}
          onQuery={(next) => {
            setQuery(next)
            setFilterExpanded(null)
          }}
          onReveal={
            active === undefined || !index.byId.has(active) ? undefined : () => reveal(active)
          }
        />
      )}
      {favorites.length > 0 && (
        <section
          data-tree="favorites"
          aria-label={t('common.favorites')}
          className="flex flex-col pb-1"
        >
          <h3 className="m-0 px-2 py-1 text-xs font-medium text-muted-foreground">
            {t('common.favorites')}
          </h3>
          <ul className="m-0 flex list-none flex-col p-0">
            {favorites.map((id) => {
              const item = node(id)
              if (item === undefined) return null
              const Glyph = glyphOf({ pref, icons, icon }, item, false, isFolder(id))
              const href = itemHref?.(item)
              const open = (): void => {
                reveal(id)
                onActiveChange?.(id)
              }
              const content = (
                <>
                  <span className={cn('inline-flex shrink-0', inkOf(pref, id))}>
                    {createElement(Glyph, { 'aria-hidden': true, size: 16 })}
                  </span>
                  <span data-tree="name" className="min-w-0 flex-1 truncate">
                    {itemLabel(item)}
                  </span>
                  <CutName name={itemLabel(item)} />
                </>
              )
              return (
                <li key={id}>
                  {href === undefined ? (
                    <button
                      type="button"
                      data-active={active === id ? '' : undefined}
                      onClick={open}
                      className={cn(ROW({ compact }), 'ps-2 text-start data-active:font-medium')}
                    >
                      {content}
                    </button>
                  ) : (
                    <AppLink
                      href={href}
                      aria-current={active === id ? 'page' : undefined}
                      onClick={(event: MouseEvent) => {
                        if (!opensElsewhere(event)) open()
                      }}
                      className={cn(
                        ROW({ compact }),
                        'ps-2 no-underline aria-[current=page]:font-medium',
                      )}
                    >
                      {content}
                    </AppLink>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {rows.length === 0 && (
        // Outside the engine's element: its keys would take Enter and Space from an app's control.
        <div className="px-2 py-2 text-sm text-muted-foreground">
          {filtering ? t('tree.noMatch', query.trim()) : (empty ?? t('tree.empty'))}
        </div>
      )}
      <div
        {...containerProps}
        role="presentation"
        aria-label={undefined}
        ref={(element) => {
          frame.current = element
          engine.registerElement(element)
        }}
        onKeyDown={onKeyDown}
        className="relative flex min-h-0 flex-1 flex-col"
      >
        <div
          ref={probe}
          aria-hidden="true"
          className={cn(ROW({ compact }), 'pointer-events-none invisible absolute')}
        />
        {rows.length > 0 && (
          <VirtualList
            role="tree"
            aria-label={label}
            aria-multiselectable={selection === 'multiple' ? true : undefined}
            count={rows.length}
            estimateSize={() => rowHeight}
            getItemKey={(i) => rows[i]?.getId() ?? i}
            keepIndex={[focusedIndex, activeIndex]}
            // The stand-in is revealed by the effect above, once: a row moving under it never scrolls.
            revealIndex={standsIn ? -1 : focusedIndex}
            overscan={8}
            className="min-h-0 flex-1 [scrollbar-gutter:stable_both-edges]"
          >
            {([virtual]) => {
              const row = virtual === undefined ? undefined : rows[virtual.index]
              if (row === undefined) return null
              return isLoadingId(row.getId()) ? (
                <LoadingRow item={row} t={t} compact={compact} />
              ) : (
                <TreeRow item={row} ctx={ctx} />
              )
            }}
          </VirtualList>
        )}
        <StickyParents frame={frame} rows={rows} rowHeight={rowHeight} ctx={ctx} engine={engine} />
        {dropLine !== null && (
          <div
            data-tree="drop-line"
            aria-hidden="true"
            style={
              {
                '--tree-drop-top': `${dropLine.top - 1}px`,
                '--tree-drop-left': `${dropLine.left}px`,
                '--tree-drop-width': `${dropLine.width}px`,
              } as CSSProperties
            }
            className="pointer-events-none absolute top-(--tree-drop-top) left-(--tree-drop-left) z-2 h-0.5 w-(--tree-drop-width) rounded-full bg-brand"
          />
        )}
      </div>
      <output className="sr-only">{said}</output>
      {customizing !== null && prefs !== undefined && (
        <Customize
          t={t}
          name={nameOf(customizing)}
          icons={icons}
          icon={pref.icons[customizing]}
          color={pref.colors[customizing]}
          onClose={() => setCustomizing(null)}
          onIcon={(key) =>
            setPref((old) => ({ ...old, icons: withKey(old.icons, customizing, key) }))
          }
          onColor={(color) =>
            setPref((old) => ({ ...old, colors: withKey(old.colors, customizing, color) }))
          }
        />
      )}
    </div>
  )
}

/** A record with `key` set to `value`, or without it for `undefined`. */
function withKey<V>(
  record: Readonly<Record<string, V>>,
  key: string,
  value: V | undefined,
): Record<string, V> {
  const next = { ...record }
  if (value === undefined) delete next[key]
  else next[key] = value
  return next
}

function sortOf<T>(
  sort: string,
  label: (item: T) => string,
  sorts: Readonly<Record<string, TreeSort<T>>> | undefined,
): ((a: T, b: T) => number) | undefined {
  if (sort === 'name') return byLabel(label)
  if (sort === 'name-desc') {
    const asc = byLabel(label)
    return (a, b) => asc(b, a)
  }
  return sorts?.[sort]?.compare
}

// ---- Rows -----------------------------------------------------------------------------------------

type RowContext<T> = {
  t: Translate<typeof treeMessages & typeof common>
  node: (id: string) => T | undefined
  itemLabel: (item: T) => string
  itemHref: TreeProps<{ id: string } & T>['itemHref']
  icon: TreeProps<{ id: string } & T>['icon']
  badge: TreeProps<{ id: string } & T>['badge']
  trailing: TreeProps<{ id: string } & T>['trailing']
  icons: Readonly<Record<string, IconComponent>> | undefined
  pref: TreePrefsState
  hidden: ReadonlySet<string>
  active: string | undefined
  /** Set with `active`: DOM focus on a row ends the active row's stand-in. */
  onRowFocus: ((id: string) => void) | undefined
  compact: boolean
  groupsOf: (id: string) => ObjectMenuGroups
  hasMenu: (id: string) => boolean
  matches: ReadonlySet<string> | null
  /** Where a row's menu is drawn; `null` before the tree has mounted. */
  popupHost: HTMLElement | null
}

const FolderGlyph: IconComponent = ({ className, size = 16 }) => (
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M1.75 4.25c0-.55.45-1 1-1h3.1l1.4 1.5h6c.55 0 1 .45 1 1v6.5c0 .55-.45 1-1 1H2.75c-.55 0-1-.45-1-1z" />
  </svg>
)

const FolderOpenGlyph: IconComponent = ({ className, size = 16 }) => (
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M1.75 12.25V4.25c0-.55.45-1 1-1h3.1l1.4 1.5h5c.55 0 1 .45 1 1v1M1.75 12.25l1.6-4.6c.14-.4.52-.65.94-.65h9.96c.69 0 1.17.68.95 1.33l-1.3 3.6c-.14.4-.52.67-.95.67H2.75c-.55 0-1-.45-1-1z" />
  </svg>
)

const FileGlyph: IconComponent = ({ className, size = 16 }) => (
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3.75 2.25c0-.28.22-.5.5-.5h5l3 3v8.5c0 .28-.22.5-.5.5h-7.5a.5.5 0 0 1-.5-.5zM9.25 1.75v3h3" />
  </svg>
)

function Chevron({ open }: { open: boolean }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn('size-3 transition-transform duration-fast ease-standard', open && 'rotate-90')}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 4 4 4-4 4" />
    </svg>
  )
}

function Star(): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-3 shrink-0 text-muted-foreground"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="m8 1.9 1.8 3.7 4 .6-2.9 2.8.7 4L8 11.1 4.4 13l.7-4L2.2 6.2l4-.6z" />
    </svg>
  )
}

type Look<T> = Pick<RowContext<T>, 'pref' | 'icons' | 'icon'>

function glyphOf<T>(
  ctx: Look<T>,
  item: T & { id: string },
  expanded: boolean,
  folder: boolean,
): IconComponent {
  const key = ctx.pref.icons[item.id]
  const custom = key === undefined ? undefined : ctx.icons?.[key]
  if (custom !== undefined) return custom
  const own = ctx.icon?.(item, { expanded, folder })
  if (own !== undefined) return own
  if (!folder) return FileGlyph
  return expanded ? FolderOpenGlyph : FolderGlyph
}

function inkOf(pref: TreePrefsState, id: string): string {
  const color = pref.colors[id]
  return color === undefined ? 'text-muted-foreground' : COLOR_INK[color]
}

/** The indent guides of a row at `level`: one hairline per ancestor, under its chevron. */
function Guides({ level }: { level: number }): ReactElement | null {
  if (level === 0) return null
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-0 flex">
      {Array.from({ length: level }, (_, i) => (
        <span
          key={i}
          className="relative w-3 shrink-0 first:ms-2 after:absolute after:inset-y-0 after:start-1.5 after:w-px after:bg-border"
        />
      ))}
    </span>
  )
}

/** Handlers of two prop sets chained, so the engine's and the menu's both run. */
function merge(a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...a, ...b }
  for (const key of Object.keys(b)) {
    const first = a[key]
    const second = b[key]
    if (typeof first === 'function' && typeof second === 'function' && key.startsWith('on')) {
      out[key] = (...args: unknown[]) => {
        ;(first as (...x: unknown[]) => void)(...args)
        ;(second as (...x: unknown[]) => void)(...args)
      }
    }
  }
  return out
}

/**
 * A link row's click: only the link opens the row, a folder never toggles by it, and a modified click
 * is left to the browser.
 */
function openByLink<T>(item: Item<T>): (event: MouseEvent<HTMLElement>) => void {
  return (event) => {
    if (!(event.target instanceof Element) || event.target.closest(ROW_LINK) === null) return
    if (opensElsewhere(event)) return
    const tree = item.getTree()
    const id = item.getId()
    tree.setSelectedItems([id])
    // Where a later Shift click starts from, as the engine's own click keeps it.
    tree.getDataRef<{ selectUpToAnchorId?: string }>().current.selectUpToAnchorId = id
    item.setFocused()
    item.primaryAction()
    // The pointer focused the link; the tree's focus lives on the row.
    event.currentTarget.focus({ preventScroll: true })
  }
}

function TreeRow<T extends { id: string }>({
  item,
  ctx,
}: {
  item: Item<T>
  ctx: RowContext<T>
}): ReactElement | null {
  'use no memo'
  const id = item.getId()
  const meta = item.getItemMeta()
  // A node with no action keeps the browser's menu and draws no "..." button.
  const hasMenu = ctx.hasMenu(id)
  const menu = useObjectMenu({ enabled: hasMenu, groups: () => ctx.groupsOf(id) })
  const data = ctx.node(id)
  if (data === undefined) return null
  const folder = item.isFolder()
  const expanded = folder && item.isExpanded()
  const Glyph = glyphOf(ctx, data, expanded, folder)
  const name = ctx.itemLabel(data)
  const badge = ctx.badge?.(data)
  const favorite = ctx.pref.favorites.includes(id)
  const renaming = item.isRenaming()
  const href = renaming ? undefined : ctx.itemHref?.(data)
  const linked = href !== undefined
  const trailing = ctx.trailing?.(data)
  const engineProps = linked ? { ...item.getProps(), onClick: openByLink(item) } : item.getProps()
  const props = merge(engineProps, menu.trigger as unknown as Record<string, unknown>)
  const tree = item.getTree()
  const dnd = tree.getState().dnd
  return (
    <>
      <div
        {...merge(props, { onFocus: () => ctx.onRowFocus?.(id) })}
        aria-selected={item.isSelected()}
        data-tree="item"
        data-selected={item.isSelected() ? '' : undefined}
        data-active={ctx.active === id ? '' : undefined}
        data-hidden={ctx.hidden.has(id) ? '' : undefined}
        data-match={ctx.matches?.has(id) === true ? '' : undefined}
        data-drop={item.isUnorderedDragTarget() ? '' : undefined}
        data-dragging={dnd?.draggedItems?.some((d) => d.getId() === id) === true ? '' : undefined}
        style={{ '--tree-depth': meta.level } as CSSProperties}
        className={cn(ROW({ compact: ctx.compact }), 'ps-[calc(var(--tree-depth)*0.75rem+0.5rem)]')}
      >
        <Guides level={meta.level} />
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground',
            // Above the row's link, with a 24 px target that stays inside the row.
            linked && folder && 'relative z-1 after:absolute after:-inset-1',
          )}
          // A click on the chevron opens or closes and never makes the node active; the keyboard has the arrows.
          onClick={(event) => {
            if (!folder) return
            event.stopPropagation()
            if (expanded) item.collapse()
            else item.expand()
          }}
        >
          {folder && <Chevron open={expanded} />}
        </span>
        <span className={cn('inline-flex shrink-0', inkOf(ctx.pref, id))}>
          {createElement(Glyph, { 'aria-hidden': true, size: 16 })}
        </span>
        {renaming ? (
          <RenameInput item={item} label={name} />
        ) : href === undefined ? (
          <span data-tree="name" className="min-w-0 flex-1 truncate">
            {name}
          </span>
        ) : (
          // The link's `after` covers the row, so a click or a middle click anywhere on it is the link's.
          <span data-tree="name" className="min-w-0 flex-1 truncate">
            <AppLink
              href={href}
              tabIndex={-1}
              className="text-inherit no-underline outline-none after:absolute after:inset-0"
            >
              {name}
            </AppLink>
          </span>
        )}
        {favorite && <Star />}
        {badge !== undefined &&
          ('count' in badge ? (
            <CountBadge
              count={badge.count}
              attention={badge.attention ?? false}
              title={badge.label}
              aria-label={badge.label}
              className="shrink-0"
            />
          ) : (
            <Status tone={badge.tone} className="shrink-0">
              {badge.label}
            </Status>
          ))}
        {linked ? (
          <span className="relative z-1 inline-flex shrink-0 empty:hidden">{trailing}</span>
        ) : (
          trailing
        )}
        {hasMenu && (
          <RowMenu
            name={name}
            groups={() => ctx.groupsOf(id)}
            t={ctx.t}
            raised={linked}
            host={ctx.popupHost}
          />
        )}
        {!renaming && <CutName name={name} />}
      </div>
      {menu.popup !== null && ctx.popupHost !== null
        ? createPortal(menu.popup, ctx.popupHost)
        : menu.popup}
    </>
  )
}

/** How long a pointer rests on a row before its cut name shows, in ms: the `Tooltip` default. */
const CUT_NAME_DELAY = 600

/**
 * The full text of a row label the row cuts, while a pointer rests on the row or the keyboard focuses
 * it. It sits inside the row and listens to it, so the row's own handlers stay as they are; the label
 * is read when it would show, since a row's width changes with the tree's.
 */
function CutName({ name }: { name: string }): ReactElement {
  const anchor = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const row = anchor.current?.parentElement
    if (row === null || row === undefined) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const show = (delay: number): void => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const label = row.querySelector('[data-tree="name"]')
        setOpen(label !== null && label.scrollWidth > label.clientWidth)
      }, delay)
    }
    const hide = (): void => {
      clearTimeout(timer)
      setOpen(false)
    }
    // A touch has no hover: there a press opens the row, and a long press its menu.
    const onEnter = (event: Event): void => {
      if ((event as PointerEvent).pointerType !== 'touch') show(CUT_NAME_DELAY)
    }
    const onFocus = (): void => {
      if (row.matches(':focus-visible')) show(0)
    }
    const listeners: Record<string, EventListener> = {
      pointerenter: onEnter,
      pointerleave: hide,
      pointerdown: hide,
      contextmenu: hide,
      focus: onFocus,
      blur: hide,
    }
    for (const [type, listener] of Object.entries(listeners)) row.addEventListener(type, listener)
    return () => {
      clearTimeout(timer)
      for (const [type, listener] of Object.entries(listeners))
        row.removeEventListener(type, listener)
    }
  }, [])
  return (
    <>
      <span ref={anchor} hidden />
      {open && (
        <Tooltip label={name} open onOpenChange={setOpen} align="start">
          <span aria-hidden="true" className="pointer-events-none absolute inset-0" />
        </Tooltip>
      )}
    </>
  )
}

function RenameInput<T>({ item, label }: { item: Item<T>; label: string }): ReactElement {
  const props = item.getRenameInputProps() as {
    ref: (element: HTMLInputElement | null) => void
    value: string
    onBlur: () => void
    onChange: (event: { target: { value: string } }) => void
  }
  const own = useRef<HTMLInputElement | null>(null)
  // Select the name once, when renaming starts; a ref callback runs on every commit and would reselect each keystroke.
  useEffect(() => {
    own.current?.select()
  }, [])
  return (
    <input
      ref={(element) => {
        props.ref(element)
        own.current = element
      }}
      value={props.value}
      onChange={props.onChange}
      onBlur={() => item.getTree().completeRenaming()}
      aria-label={label}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        // An IME composition's Enter confirms the composition, never the name.
        if (event.nativeEvent.isComposing || event.keyCode === 229) event.stopPropagation()
      }}
      className="h-6 min-w-0 flex-1 cursor-text rounded-inset border border-brand bg-field px-1 text-sm text-foreground outline-none"
    />
  )
}

function LoadingRow<T>({
  item,
  t,
  compact,
}: {
  item: Item<T>
  t: Translate<typeof treeMessages & typeof common>
  compact: boolean
}): ReactElement {
  const meta = item.getItemMeta()
  const props = item.getProps()
  return (
    <div
      {...props}
      aria-busy="true"
      aria-disabled="true"
      aria-label={t('common.loading')}
      data-tree="item"
      style={{ '--tree-depth': meta.level } as CSSProperties}
      className={cn(
        ROW({ compact }),
        'cursor-default ps-[calc(var(--tree-depth)*0.75rem+1.875rem)] text-muted-foreground',
      )}
    >
      <Guides level={meta.level} />
      <span className="min-w-0 flex-1 truncate italic">{t('common.loading')}</span>
    </div>
  )
}

function RowMenu({
  name,
  groups,
  t,
  raised,
  host,
}: {
  name: string
  groups: () => ObjectMenuGroups
  t: Translate<typeof treeMessages & typeof common>
  /** Above the row's link. */
  raised: boolean
  /** Where the menu is drawn, outside the frame the tree takes keys from. */
  host: HTMLElement | null
}): ReactElement {
  const [open, setOpen] = useState(false)
  const shown = open ? groups() : []
  return (
    // React bubbles the menu's clicks through here to the row: they stop here, and a followed router
    // link still closes the menu.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- stops propagation only; the button inside carries the interaction
    <span
      className={cn('ms-auto inline-flex shrink-0', raised && 'relative z-1')}
      onClick={stopAtPopup}
    >
      <ActionRunScope>
        <Menu open={open} onOpenChange={setOpen}>
          <MenuTrigger
            render={
              <Button
                size="sm"
                shape="icon"
                variant="ghost"
                aria-label={t('common.actionsFor', name)}
                tabIndex={-1}
                className="size-6 opacity-0 group-hover/row:opacity-100 group-focus-visible/row:opacity-100 group-data-selected/row:opacity-100 data-open:opacity-100 pointer-coarse:opacity-100"
              />
            }
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
              <circle cx="3" cy="8" r="1.3" />
              <circle cx="8" cy="8" r="1.3" />
              <circle cx="13" cy="8" r="1.3" />
            </svg>
          </MenuTrigger>
          <MenuContent align="end" {...(host !== null && { container: host })}>
            {shown.map((group, i) => (
              <MenuGroupItems key={i} first={i === 0} actions={group} />
            ))}
          </MenuContent>
        </Menu>
      </ActionRunScope>
    </span>
  )
}

function MenuGroupItems({
  first,
  actions,
}: {
  first: boolean
  actions: readonly Action[]
}): ReactElement {
  return (
    <>
      {!first && <MenuSeparator />}
      {actionMenuItems(actions, undefined)}
    </>
  )
}

// ---- Sticky parents -------------------------------------------------------------------------------

/**
 * The open ancestors of the first visible row, pinned over the top while their children scroll (VS
 * Code's sticky scroll). It owns its scroll state, so a scroll renders it alone. A click scrolls back
 * to that ancestor; the rows are a pointer aid, the tree keeps every one for the keyboard.
 */
function StickyParents<T extends { id: string }>({
  frame,
  rows,
  rowHeight,
  ctx,
  engine,
}: {
  frame: { current: HTMLDivElement | null }
  rows: readonly Item<T>[]
  rowHeight: number
  ctx: RowContext<T>
  engine: Engine<T>
}): ReactElement | null {
  'use no memo'
  const [top, setTop] = useState(0)
  useEffect(() => {
    const scroller = frame.current?.querySelector<HTMLElement>('[data-slot="virtual-list"]')
    if (scroller === null || scroller === undefined) return
    const onScroll = (): void => setTop(scroller.scrollTop)
    scroller.addEventListener('scroll', onScroll, { passive: true })
    // A list that came back may be a new one at the top, with no scroll event to say so.
    onScroll()
    return () => scroller.removeEventListener('scroll', onScroll)
  }, [frame, rows.length])
  if (top <= 0 || rows.length === 0) return null
  const first = Math.floor(top / rowHeight)
  const ancestorsOf = (at: number): number[] => {
    const out: number[] = []
    let parent = rows[at]?.getItemMeta().parentId
    while (parent !== undefined && parent !== null && parent !== TREE_ROOT) {
      const meta = engine.getItemInstance(parent).getItemMeta()
      out.push(meta.index)
      parent = meta.parentId
    }
    return out.toReversed()
  }
  const stuck: number[] = []
  while (stuck.length < STICKY_MAX) {
    const next = ancestorsOf(first + stuck.length)[stuck.length]
    if (next === undefined) break
    stuck.push(next)
  }
  if (stuck.length === 0) return null
  return (
    <div
      data-tree="sticky"
      aria-hidden="true"
      className="absolute inset-x-0 top-0 z-sticky flex flex-col bg-surface shadow-raised"
    >
      {stuck.map((at) => {
        const row = rows[at]
        const data = row === undefined ? undefined : ctx.node(row.getId())
        if (row === undefined || data === undefined) return null
        const Glyph = glyphOf(ctx, data, true, true)
        return (
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- a pointer shortcut to a row the tree already holds for the keyboard
          <div
            key={row.getId()}
            onClick={() => {
              const scroller = frame.current?.querySelector<HTMLElement>(
                '[data-slot="virtual-list"]',
              )
              scroller?.scrollTo({ top: at * rowHeight })
              row.setFocused()
              engine.updateDomFocus()
            }}
            style={{ '--tree-depth': row.getItemMeta().level } as CSSProperties}
            className={cn(
              ROW({ compact: ctx.compact }),
              'ps-[calc(var(--tree-depth)*0.75rem+0.5rem)]',
            )}
          >
            <Guides level={row.getItemMeta().level} />
            <span className="inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground">
              <Chevron open />
            </span>
            <span className={cn('inline-flex shrink-0', inkOf(ctx.pref, row.getId()))}>
              {createElement(Glyph, { 'aria-hidden': true, size: 16 })}
            </span>
            <span data-tree="name" className="min-w-0 flex-1 truncate">
              {ctx.itemLabel(data)}
            </span>
            <CutName name={ctx.itemLabel(data)} />
          </div>
        )
      })}
    </div>
  )
}

// ---- Header ---------------------------------------------------------------------------------------

function TreeHeader<T>({
  label,
  labelTooltip,
  t,
  creates,
  onCreate,
  onCollapseAll,
  sort,
  sorts,
  onSort,
  showHidden,
  canHide,
  onShowHidden,
  query,
  onQuery,
  onReveal,
}: {
  label: string
  labelTooltip: string | undefined
  t: Translate<typeof treeMessages & typeof common>
  creates: boolean
  onCreate: (kind: 'file' | 'folder') => void
  onCollapseAll: () => void
  sort: string
  sorts: Readonly<Record<string, TreeSort<T>>> | undefined
  onSort: (sort: string) => void
  showHidden: boolean
  canHide: boolean
  onShowHidden: (show: boolean) => void
  query: string
  onQuery: (query: string) => void
  onReveal: (() => void) | undefined
}): ReactElement {
  const [filtering, setFiltering] = useState(query !== '')
  const filterBox = useRef<HTMLInputElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  // The box takes focus when it opens, once; a ref callback would take it back on every commit.
  useEffect(() => {
    if (filtering) filterBox.current?.focus()
  }, [filtering])
  return (
    <div data-tree="header" className="flex flex-col gap-1 pb-1">
      <div className="flex min-h-ctl items-center gap-0.5 ps-2 pe-1 pointer-coarse:gap-2.5 pointer-coarse:pe-2.5">
        <HeaderTitle label={label} tooltip={labelTooltip} />
        {creates && (
          <>
            <HeaderButton label={t('tree.newFile')} onClick={() => onCreate('file')}>
              <path d="M3.75 2.25c0-.28.22-.5.5-.5h5l3 3v8.5c0 .28-.22.5-.5.5h-7.5a.5.5 0 0 1-.5-.5zM8 7.5v4M6 9.5h4" />
            </HeaderButton>
            <HeaderButton label={t('tree.newFolder')} onClick={() => onCreate('folder')}>
              <path d="M1.75 4.25c0-.55.45-1 1-1h3.1l1.4 1.5h6c.55 0 1 .45 1 1v6.5c0 .55-.45 1-1 1H2.75c-.55 0-1-.45-1-1zM8 7v4M6 9h4" />
            </HeaderButton>
          </>
        )}
        {onReveal !== undefined && (
          <HeaderButton label={t('tree.revealActive')} onClick={onReveal}>
            <circle cx="8" cy="8" r="2.25" />
            <path d="M8 1.75v2M8 12.25v2M1.75 8h2M12.25 8h2" />
          </HeaderButton>
        )}
        <Menu onOpenChange={(open: boolean) => setMenuOpen(open)}>
          <Tooltip label={t('common.sort')} open={menuOpen ? false : undefined}>
            <MenuTrigger
              render={
                <Button
                  size="sm"
                  shape="icon"
                  variant="ghost"
                  aria-label={t('common.sort')}
                  className="size-6 focus-visible:-outline-offset-2 pointer-coarse:mx-0"
                />
              }
            >
              <svg
                viewBox="0 0 16 16"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M2.75 4.25h10.5M4.75 8h6.5M6.75 11.75h2.5" />
              </svg>
            </MenuTrigger>
          </Tooltip>
          <MenuContent align="end">
            <MenuRadioGroup value={sort} onValueChange={(value: string) => onSort(value)}>
              <MenuRadioItem value="manual">{t('tree.sortManual')}</MenuRadioItem>
              <MenuRadioItem value="name">{t('tree.sortName')}</MenuRadioItem>
              <MenuRadioItem value="name-desc">{t('tree.sortNameDesc')}</MenuRadioItem>
              {Object.entries(sorts ?? {}).map(([key, own]) => (
                <MenuRadioItem key={key} value={key}>
                  {own.label}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            {canHide && (
              <>
                <MenuSeparator />
                <MenuCheckboxItem
                  checked={showHidden}
                  onCheckedChange={(checked: boolean) => onShowHidden(checked)}
                >
                  {t('tree.showHidden')}
                </MenuCheckboxItem>
              </>
            )}
          </MenuContent>
        </Menu>
        <HeaderButton label={t('tree.collapseAll')} onClick={onCollapseAll}>
          <path d="M4.75 6.5 8 3.25l3.25 3.25M4.75 12.75 8 9.5l3.25 3.25" />
        </HeaderButton>
        <HeaderButton
          label={t('tree.filter')}
          pressed={filtering}
          onClick={() => {
            if (filtering) onQuery('')
            setFiltering(!filtering)
          }}
        >
          <path d="M2.25 3.25h11.5l-4.5 5.25v4.25l-2.5 1v-5.25z" />
        </HeaderButton>
      </div>
      {filtering && (
        <Input
          size="sm"
          aria-label={t('tree.filter')}
          placeholder={t('tree.filter')}
          autoComplete="off"
          ref={filterBox}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            onQuery('')
            setFiltering(false)
          }}
        />
      )}
    </div>
  )
}

/** The header's title; with a tooltip it is a tab stop, so the keyboard reaches the text too. */
function HeaderTitle({
  label,
  tooltip,
}: {
  label: string
  tooltip: string | undefined
}): ReactElement {
  const describedBy = useId()
  const ink = 'min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground'
  if (!tooltip) return <span className={ink}>{label}</span>
  return (
    <>
      <Tooltip label={tooltip} align="start">
        <span
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the only keyboard way to the tooltip
          tabIndex={0}
          aria-describedby={describedBy}
          className={cn(ink, 'rounded-ctrl focus-ring focus-visible:-outline-offset-2')}
        >
          {label}
        </span>
      </Tooltip>
      <span id={describedBy} hidden>
        {tooltip}
      </span>
    </>
  )
}

function HeaderButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string
  onClick: () => void
  pressed?: boolean
  children: ReactNode
}): ReactElement {
  return (
    <Tooltip label={label}>
      <Button
        size="sm"
        shape="icon"
        variant="ghost"
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
        className="size-6 focus-visible:-outline-offset-2 pointer-coarse:mx-0"
      >
        <svg
          viewBox="0 0 16 16"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {children}
        </svg>
      </Button>
    </Tooltip>
  )
}

// ---- Icon and color -------------------------------------------------------------------------------

function Customize({
  t,
  name,
  icons,
  icon,
  color,
  onClose,
  onIcon,
  onColor,
}: {
  t: Translate<typeof treeMessages & typeof common>
  name: string
  icons: Readonly<Record<string, IconComponent>> | undefined
  icon: string | undefined
  color: TreeColor | undefined
  onClose: () => void
  onIcon: (key: string | undefined) => void
  onColor: (color: TreeColor | undefined) => void
}): ReactElement {
  const choices = Object.entries(icons ?? {})
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent title={t('tree.customize')} description={name} size="sm">
        {choices.length > 0 && (
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 text-sm font-medium">{t('tree.icon')}</legend>
            <div className="flex flex-wrap gap-1">
              <Button
                size="sm"
                variant={icon === undefined ? 'secondary' : 'ghost'}
                aria-pressed={icon === undefined}
                onClick={() => onIcon(undefined)}
              >
                {t('common.default')}
              </Button>
              {choices.map(([key, Glyph]) => (
                <Button
                  key={key}
                  size="sm"
                  shape="icon"
                  variant={icon === key ? 'secondary' : 'ghost'}
                  aria-label={key}
                  aria-pressed={icon === key}
                  onClick={() => onIcon(key)}
                >
                  {createElement(Glyph, { 'aria-hidden': true, size: 16 })}
                </Button>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-medium">{t('common.color')}</legend>
          <SwatchPicker
            aria-label={t('common.color')}
            value={color as SwatchToken | undefined}
            onValueChange={(token) => onColor(token as TreeColor)}
            options={TREE_COLORS.map((value) => ({ value, label: t('tree.colorName', value) }))}
          />
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              onIcon(undefined)
              onColor(undefined)
            }}
          >
            {t('tree.reset')}
          </Button>
          <Button variant="primary" onClick={onClose}>
            {t('common.done')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export type { TreeChildren } from '../core/tree-model'
export type { TreeIndex }
