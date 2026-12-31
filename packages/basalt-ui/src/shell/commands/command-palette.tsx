import { lazy, Suspense, useContext, useEffect, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import type { OverlayPresent } from '../../ui/overlay-presenter'
import { RailControlProvider } from '../parts/grid'
import { currentArea } from './area'
import { useChordBindings, usePaletteKeys } from './bindings'
import { SHELL_PALETTE } from './define-commands'
import type { CommandSet } from './define-commands'
import type { PaletteGroup, PaletteResult, PaletteSource } from './palette-sources'
import type { PaletteActions } from './palette-types'
import { useActionRunScope } from '../../core/action-run'
import type { RankFn } from './rank'
import { useRunnable } from './runnable'
import { ShortcutOverlay } from './shortcut-overlay'

/** The palette's dialog and its combobox, loaded on the first opening. */
const CommandPaletteView = lazy(async () => ({
  default: (await import('./palette-dialog')).CommandPaletteView,
}))

export type CommandPaletteProps = {
  commands: CommandSet
  /** Orders and filters the command rows for a query. Default: prefix, word start, substring, subsequence. */
  rank?: RankFn
  /** Controlled state, for `AppShell search={{ onOpen }}`; without it the palette keeps its own. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  placeholder?: string
  /**
   * How it opens: `auto` is a full-height sheet with the field on top on a phone (compact width,
   * coarse pointer) and a dialog anchored near the top elsewhere; `popup` and `sheet` force one.
   */
  present?: OverlayPresent
  /**
   * Record search beside the commands: one group per source, headed by its `label`. While typing, the
   * default rank puts first the group with the best match; ties, and a custom `rank`, keep the commands
   * first. See `PaletteSource`; a parts app, which cannot import
   * `basalt-ui/shell`, names the record types from the root `basalt-ui` entry.
   */
  sources?: readonly PaletteSource[]
  /**
   * The acts of the thing in view, as the palette's first group: ranked like commands, an act with a
   * reason grey under it, `confirm` asked first and each `chord` bound.
   */
  actions?: PaletteActions | undefined
  /**
   * The app's own groups ('Recent', 'This page'), after the `actions` group and before the command groups. Called with the trimmed
   * query (`''` on opening) while the palette is open; groups and rows are drawn as returned, so the
   * app filters and orders them, and an empty group is left out.
   */
  groups?: (query: string) => readonly PaletteGroup[]
  /**
   * Where a record row's `actions` show. `buttons` (default) draws them at rest; `menu` draws
   * none. In both, right click, long press and Shift+F10 on the highlighted row open them as a menu.
   */
  rowActions?: 'buttons' | 'menu'
  /** Stands under the list, outside its scroll: what Enter and right click do. */
  footer?: ReactNode
  /** Marks the typed words in each row's title and detail; `Marked` does the same in a preview. */
  mark?: boolean
  /**
   * A pane beside the list for the highlighted row of `groups` or `sources`, called with that row and
   * the trimmed query; a command row leaves it empty. The row's type leaves out `to` and `run`:
   * the pane shows a record, choosing the row opens it. It gives the palette its wide form from a
   * 1200 px viewport: a wide dialog of one height, the pane scrolling on its own while focus stays
   * in the field. Below that, and in the sheet, the list stands alone. A source's remembered row
   * carries only its text, so read anything else by `id`.
   */
  preview?: (row: Omit<PaletteResult, 'to'>, query: string) => ReactNode
}

/**
 * The command palette and the app's one key listener. It lists every command of the set, every
 * `defineNav` item and the built-ins (Toggle sidebar only where a rail is drawn: not without an
 * `AppShell`, nor in the top layout), opens on `Mod+K`, and ranks with `rank`. Escape closes only the
 * top layer: the palette, never the dialog it was opened over. Mount it once, inside `AppShell`,
 * so `shell.toggle-rail` has a rail to toggle and the nav is registered. It is the app's one
 * palette: while an `AppShell` is mounted, `BasaltProvider` mounts no Spotlight of its own. Hand
 * the shell's search row the same open state (`search={{ onOpen }}`, as in the example).
 * Lists the app fills itself ('Recent', 'This page') go in `groups`, drawn after the `actions` group, each row with an
 * icon, a `reference` and a `kind` column; never compose a command list of your own for them.
 *
 * It also binds every chord of the set: a command fires when its chord is pressed, `enabled()` holds
 * and focus is inside its `area` (or it has none). A chord with no modifier never fires in a text
 * field and a bare `Enter` or `Space` never fires on a focused control, so the control keeps its key.
 * A chord may be a sequence (`g n`): each step must follow the last within a second.
 *
 * `?` (outside a text field) opens the keyboard-shortcut list, drawn from this same `commands` set,
 * the nav's `Mod+1`..`Mod+9` and the shell's own chords, grouped by the command's `group` (else its
 * `area`) and limited to what fires where focus is; a sequence reads `g` then `n`. It is part of the
 * palette, so no chord can be declared and missing from it, and `?` is reserved like `Mod+K`. A key
 * that is no command is listed there too once its `useHotkey` carries `meta: { name }`.
 *
 * `sources` add record search to the same list. While the query is empty each source shows the
 * results opened from it last (its recents, kept per source id); a typed query is sent to every
 * source's `search` after 150 ms of rest, and a newer query or closing aborts the older call through
 * its `signal`. A source's rows keep the order it returned. Choosing a result (Enter or a click)
 * closes the palette, records the recent and opens its `to`. A result's `actions` draw as small
 * trailing buttons (`rowActions="menu"` draws none), and `Mod+Enter` runs the first action of the
 * highlighted row. Right click, a long press and Shift+F10 open the same list as a menu.
 *
 * A group with `tiles` is a grid, two or three across; the arrows walk it by row, and left and right
 * walk it while the field is empty. `footer` stands under the list.
 *
 * `groups` are lists the app fills itself, drawn after the `actions` group. A row there takes the same icon, `reference`,
 * `kind`, `detail` and `actions` as a source's result, and opens `to` or calls `run`. Once one
 * listed row has a `reference` or a `kind`, that column is reserved on every row; a command's keys
 * sit in the reference column, and a command's `kind` (`defineCommands`) in the kind column.
 *
 * @useWhen the app has commands, shortcuts or a destination list worth reaching from the keyboard
 * @neverWhen the app has a handful of screens and no actions (the rail is the whole navigation)
 * @instead AppShell
 *
 * @example
 * <AppShell nav={NAV} brand={{ name: 'Argo' }} search={{ onOpen: () => setOpen(true) }}>
 *   <Outlet />
 *   <CommandPalette commands={COMMANDS} open={open} onOpenChange={setOpen} sources={[SUPPLIERS]} />
 * </AppShell>
 *
 * @example
 * <CommandPalette
 *   commands={COMMANDS}
 *   groups={(query) => [
 *     { label: 'This page', rows: pageActions(query).map((a) => ({ id: a.id, title: a.title, kind: 'Action', run: a.run })) },
 *   ]}
 * />
 *
 * @example
 * const SUPPLIERS: PaletteSource = {
 *   id: 'suppliers',
 *   label: 'Suppliers',
 *   search: async (query, signal) => {
 *     const found = await findSuppliers(query, { signal })
 *     return found.map((s) => ({ id: s.id, title: s.name, kind: 'Supplier', detail: s.city, to: `/suppliers/${s.id}` }))
 *   },
 * }
 */
export function CommandPalette({
  commands,
  rank,
  open: openProp,
  onOpenChange,
  placeholder,
  present,
  sources,
  groups,
  actions,
  mark,
  preview,
  rowActions,
  footer,
}: CommandPaletteProps): ReactElement {
  const rail = useContext(RailControlProvider)
  const [own, setOwn] = useState(false)
  const open = openProp ?? own
  const [area, setArea] = useState<string | undefined>(undefined)
  // The dialog stays mounted after its first opening, for its exit transition and its recents.
  const [opened, setOpened] = useState(open)
  if (open && !opened) setOpened(true)

  const setOpen = (next: boolean): void => {
    if (next === open) return
    setOwn(next)
    onOpenChange?.(next)
  }

  // Read at the opening, before the dialog loads and takes the focus.
  useIsomorphicLayoutEffect(() => {
    if (open) setArea(currentArea())
  }, [open])

  // Every command the keyboard can reach: the set's, the nav's and the live actions of the page.
  const { run, dialog } = useActionRunScope()
  const runnable = useRunnable(commands, actions && { ...actions, run }, run)

  useEffect(
    () =>
      commands.bind({
        toggleRail: () => rail?.toggle(),
        togglePalette: () => setOpen(!open),
      }),
    // `setOpen` closes over `open` and the props; the binding is replaced whenever those move.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [commands, rail, open, onOpenChange, openProp],
  )

  useChordBindings(runnable)
  // The palette owns the keyboard while it is open: Escape closes the top layer only, and its own
  // chord closes it; nothing else fires.
  usePaletteKeys({
    open,
    close: () => setOpen(false),
    toggle: commands.entries.find((entry) => entry.id === SHELL_PALETTE)?.steps ?? [],
  })

  return (
    <>
      <ShortcutOverlay commands={commands} actions={actions && { ...actions, run }} />
      {dialog}
      {opened && (
        <Suspense fallback={null}>
          <CommandPaletteView
            open={open}
            setOpen={setOpen}
            runnable={runnable}
            run={run}
            area={area}
            // Toggle sidebar acts on the rail: with no shell, or in the top layout that draws none, it is not listed.
            railDrawn={rail !== null && rail.drawn !== false}
            {...(rank !== undefined && { rank })}
            {...(placeholder !== undefined && { placeholder })}
            {...(present !== undefined && { present })}
            {...(sources !== undefined && { sources })}
            {...(groups !== undefined && { groups })}
            {...(actions !== undefined && { actions })}
            {...(mark !== undefined && { mark })}
            {...(preview !== undefined && { preview })}
            {...(rowActions !== undefined && { rowActions })}
            {...(footer !== undefined && { footer })}
          />
        </Suspense>
      )}
    </>
  )
}
