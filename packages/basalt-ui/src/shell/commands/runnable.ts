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
import { liveActions, subscribeLiveActions } from '../../core/live-actions'
import type { LiveAction } from '../../core/live-actions'
import { navFor } from '../../router/nav/registry'
import { useLocale } from '../../core/use-locale'
import { reservedOwner } from './define-commands'
import type { CommandSet } from './define-commands'
import { navCommands } from './nav-commands'
import { openResult } from './palette-sources'
import { paletteItemOf } from './rank'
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

/**
 * The set's commands, the nav's destinations and the live actions, in that order, every label read
 * at the provider's locale (an input of the memo, so a language switch relists them).
 */
export function useRunnable(commands: CommandSet): readonly PaletteItem[] {
  const t = useMessages(shell)
  const router = useRouter()
  const locale = useLocale()
  const nav = navFor(router)
  const live = useSyncExternalStore(subscribeLiveActions, liveActions, () => NO_LIVE)
  return useMemo<readonly PaletteItem[]>(
    () => [
      ...commands.entries.map((entry) => paletteItemOf(entry, locale)),
      ...(nav === undefined ? [] : navCommands(nav, t)).map((cmd): PaletteItem => ({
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
      ...live.map((action): PaletteItem => ({
        id: action.id,
        label: readLabel(action.label, locale),
        group: action.group,
        icon: action.icon,
        chord: action.chord,
        destructive: action.destructive,
        steps: liveSteps(action),
        enabled: action.live,
        bound: true,
        run: () => {
          const link = action.perform()
          if (link !== undefined) openResult(router, link.href)
        },
      })),
    ],
    [commands, nav, live, router, locale, t],
  )
}
