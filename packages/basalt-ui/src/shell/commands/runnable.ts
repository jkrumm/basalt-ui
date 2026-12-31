/**
 * Everything the keyboard reaches, as one list: the set's commands (built-ins first), the nav's
 * destinations and the live actions a mounted part offers on the reader's record. The palette lists
 * it, binds its chords and the shortcut overlay prints it, so a chord that fires is a chord listed.
 */
import { useRouter } from '@tanstack/react-router'
import { useMemo, useSyncExternalStore } from 'react'
import { requestMainFocus } from '../../common/focus'
import { parseChordSequence } from '../../core/chord'
import type { Chord } from '../../core/chord'
import { readLabel } from '../../core/label'
import { actionEnabled, actionReason } from '../../core/action'
import type { ActionRun } from '../../core/action-run-context'
import { liveActions, subscribeLiveActions } from '../../core/live-actions'
import type { LiveAction } from '../../core/live-actions'
import { declaredNavFor, navFor } from '../../router/nav/registry'
import { useLocale } from '../../core/use-locale'
import { reservedOwner } from './define-commands'
import type { CommandEntry, CommandSet } from './define-commands'
import { navCommands } from './nav-commands'
import { openResult } from './palette-sources'
import { paletteItemOf } from './rank'
import type { PaletteActions } from './palette-types'
import type { PaletteItem } from './rank'
import { useMessages } from '../../core/messages/use-messages'
import { shell } from '../../core/messages/shell'

const NO_LIVE: readonly LiveAction[] = []

/** A live action's steps; a chord that does not parse or that the shell reserves binds nothing. */
function liveSteps(action: LiveAction): readonly Chord[] {
  if (action.chord === undefined) return []
  try {
    const steps = parseChordSequence(action.chord)
    const owner = reservedOwner(steps[0] as Chord)
    if (owner === undefined) return steps
    console.error(
      `[basalt] action "${action.id}" takes ${action.chord}, which the shell reserves for ${owner}`,
    )
  } catch (error) {
    console.error(`[basalt] action "${action.id}": ${(error as Error).message}`)
  }
  return []
}

/** A live action as a palette row. */
function liveItem(
  action: LiveAction,
  locale: string,
  router: Parameters<typeof openResult>[0],
): PaletteItem {
  return {
    id: action.id,
    label: readLabel(action.label, locale),
    group: action.group,
    icon: action.icon,
    chord: action.chord,
    destructive: action.destructive,
    steps: liveSteps(action),
    enabled: action.live,
    reason: action.reason,
    note: action.note,
    toChat: action.toChat,
    bound: true,
    run: () => {
      const link = action.perform()
      if (link !== undefined) openResult(router, link.href)
    },
  }
}

/** The palette id of one of the app's own acts: its group's rows are found by it, never by the heading. */
export function ownActionId(action: { readonly id: string }): string {
  return `actions:${action.id}`
}

/** The app's own acts, which already hold their record, run through the palette's scope. */
function ownLiveActions({
  label,
  actions,
  run,
}: PaletteActions & { run: ActionRun }): LiveAction[] {
  return actions.map((action) => ({
    id: ownActionId(action),
    label: action.label,
    group: label,
    icon: action.icon,
    chord: action.chord,
    destructive: action.destructive,
    toChat: action.toChat,
    note: () => action.note?.(undefined),
    live: () => actionEnabled(action, undefined),
    reason: () => actionReason(action, undefined),
    perform: () => {
      if (!actionEnabled(action, undefined)) return undefined
      if (action.href !== undefined) return { href: action.href }
      run(action, undefined)
      return undefined
    },
  }))
}

/** A command's row: one with `confirm` asks through `ask` before it runs, from the row and the chord. */
function commandItem(entry: CommandEntry, locale: string, ask: ActionRun | undefined): PaletteItem {
  const item = paletteItemOf(entry, locale)
  const { id, label, run, confirm, destructive } = entry
  if (confirm === undefined || ask === undefined) return item
  return {
    ...item,
    run: () => ask({ id, label, run, confirm, destructive }, undefined),
  }
}

/**
 * The set's commands, the nav's destinations and the live actions, in that order, every label read
 * at the provider's locale (an input of the memo, so a language switch relists them).
 */
export function useRunnable(
  commands: CommandSet,
  own?: PaletteActions & { run: ActionRun },
  /** The scope that asks a command's `confirm`: only a caller that runs the rows passes it. */
  ask?: ActionRun,
): readonly PaletteItem[] {
  const t = useMessages(shell)
  const router = useRouter()
  const locale = useLocale()
  const nav = navFor(router)
  const declared = declaredNavFor(router)
  const live = useSyncExternalStore(subscribeLiveActions, liveActions, () => NO_LIVE)
  return useMemo<readonly PaletteItem[]>(
    () => [
      ...(own === undefined ? [] : ownLiveActions(own)).map((action) =>
        liveItem(action, locale, router),
      ),
      ...commands.entries.map((entry) => commandItem(entry, locale, ask)),
      ...(nav === undefined ? [] : navCommands(nav, t, declared)).map((cmd): PaletteItem => ({
        id: cmd.id,
        label: cmd.label,
        group: cmd.group,
        ...(cmd.chord !== undefined && { chord: cmd.chord }),
        ...(cmd.keywords.length > 0 && { keywords: cmd.keywords }),
        steps: cmd.chord === undefined ? [] : parseChordSequence(cmd.chord),
        run: () => {
          requestMainFocus()
          void router.navigate({ ...cmd.item.link } as never)
        },
      })),
      ...live.map((action) => liveItem(action, locale, router)),
    ],
    [own, ask, commands, nav, declared, live, router, locale, t],
  )
}
