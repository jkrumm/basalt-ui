import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'
import { Dialog, DialogContent } from '../../ui/dialog'
import { currentArea } from './area'
import { appShortcuts } from './bindings'
import type { AppShortcut } from './bindings'
import { ChordKeys } from '../../core/chord-keys'
import type { CommandSet } from './define-commands'
import type { ActionRun } from '../../core/action-run-context'
import type { PaletteActions } from './palette-types'
import { useRunnable } from './runnable'
import { shortcutGroups } from './shortcut-rows'
import { commandLabel, groupName, shortcutsName } from './define-commands'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { dialogs } from '../../core/messages/dialogs'
import { shell } from '../../core/messages/shell'

/**
 * The keyboard-shortcut list `CommandPalette` renders: the same `useRunnable` list its key listener
 * binds (every command with a chord, a sequence as `g` then `n`, the nav's `Mod+1`..`Mod+9`, the
 * shell's own and the live actions of the page), grouped like the palette: `group`, else `area`. It lists what fires where focus is:
 * the global commands plus those of the `Page area` focus is in, then the app's `useHotkey` keys
 * that carry `meta.name`. The built-in `shell.shortcuts`
 * (`?`, never in a text field) toggles it. Internal: it is not a public export, so an app cannot
 * mount the palette and forget the list.
 */
export function ShortcutOverlay({
  commands,
  actions,
}: {
  commands: CommandSet
  /** `CommandPalette actions`: their chords are bound, so they are listed. */
  actions?: (PaletteActions & { run: ActionRun }) | undefined
}): ReactElement {
  const t = useMessages(shell, common, dialogs)
  const [open, setOpen] = useState(false)
  const [area, setArea] = useState<string | undefined>(undefined)

  const [keys, setKeys] = useState<readonly AppShortcut[]>([])

  // Every opening reads the area focus is in and the app's keys, before the dialog takes the focus.
  useIsomorphicLayoutEffect(() => {
    if (!open) return
    setArea(currentArea())
    setKeys(appShortcuts())
  }, [open])

  useEffect(() => commands.bind({ toggleShortcuts: () => setOpen((was) => !was) }), [commands])

  const runnable = useRunnable(commands, actions)
  const groups = open ? shortcutGroups([...runnable, ...keys], area) : []

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title={shortcutsName(t)} description={t('shell.pressToOpen')}>
        <div data-slot="shortcut-overlay" className="flex flex-col gap-4">
          {groups.map((group) => (
            <section key={group.name} className="flex flex-col gap-1">
              <h3 className="text-micro font-medium tracking-wide text-faint uppercase">
                {groupName(t, group.name)}
              </h3>
              <ul className="flex flex-col">
                {group.rows.map((row) => (
                  <li key={row.id} className="flex items-center gap-3 py-1 text-sm">
                    <span className="min-w-0 flex-1 truncate">{commandLabel(t, row)}</span>
                    <ChordKeys steps={row.steps} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
