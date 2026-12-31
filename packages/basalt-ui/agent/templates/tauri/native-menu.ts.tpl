/**
 * The app's menu bar, built from its commands (`basalt-ui/shell`) beside the system menus. A picked
 * item runs its command through `runMenuCommand`, so it obeys `enabled()`, areas and open questions
 * like a typed chord; no key event is faked.
 *
 * Scaffold written by `basalt-ui init --tauri`. This file is yours.
 */
import { isTauri } from '@tauri-apps/api/core'
import type { MenuItem, PredefinedMenuItemOptions } from '@tauri-apps/api/menu'
import { runMenuCommand, toMenuTemplate } from 'basalt-ui/shell'
import type { CommandMap, CommandSet, MenuGroups } from 'basalt-ui/shell'

type System = PredefinedMenuItemOptions['item']

const APP: readonly System[] = [
  { About: null },
  'Separator',
  'Services',
  'Separator',
  'Hide',
  'HideOthers',
  'ShowAll',
  'Separator',
  'Quit',
]

/** The system items of the menus an app may name too: its own items follow them. */
const SYSTEM: Readonly<Record<string, readonly System[]>> = {
  Edit: ['Undo', 'Redo', 'Separator', 'Cut', 'Copy', 'Paste', 'SelectAll'],
  View: ['Fullscreen'],
  Window: ['Minimize', 'Maximize', 'Separator', 'CloseWindow'],
}

export async function installNativeMenu<T extends CommandMap>(
  commands: CommandSet<T>,
  menus: MenuGroups<T>,
): Promise<void> {
  if (!isTauri()) return
  // Loaded only in the shell, so the web build's entry carries none of it.
  const [{ Menu, MenuItem, PredefinedMenuItem, Submenu }, { getCurrentWindow }] = await Promise.all(
    [import('@tauri-apps/api/menu'), import('@tauri-apps/api/window')],
  )
  const read = () => toMenuTemplate(commands, { menus })
  const shown: { id: string; item: MenuItem; enabled: boolean }[] = []

  /** Sets the items whose `enabled()` changed. */
  const refresh = (): void => {
    const now = new Map(
      read()
        .flatMap((group) => group.items)
        .flatMap((item) => (item.type === 'item' ? [[item.id, item.enabled] as const] : [])),
    )
    for (const entry of shown) {
      const enabled = now.get(entry.id) ?? entry.enabled
      if (enabled === entry.enabled) continue
      entry.enabled = enabled
      void entry.item.setEnabled(enabled)
    }
  }

  const system = (item: System) => PredefinedMenuItem.new({ item })
  const groups = read()
  const own = async (title: string) => {
    const items = []
    for (const each of groups.find((group) => group.label === title)?.items ?? []) {
      if (each.type === 'separator') {
        items.push(await system('Separator'))
        continue
      }
      const options = {
        id: each.id,
        text: each.label,
        enabled: each.enabled,
        action: () => void runMenuCommand(commands, each.id).finally(refresh),
      }
      const { accelerator } = each
      // A key the platform cannot name leaves its item without one, not the app without a menu.
      const item =
        accelerator === undefined
          ? await MenuItem.new(options)
          : await MenuItem.new({ ...options, accelerator }).catch(() => MenuItem.new(options))
      shown.push({ id: each.id, item, enabled: each.enabled })
      items.push(item)
    }
    return items
  }

  const titles = new Set([
    ...groups.filter((group) => group.label === 'File').map((group) => group.label),
    'Edit',
    'View',
    ...groups.map((group) => group.label).filter((title) => title !== 'Window'),
    'Window',
  ])
  const submenus = [await Submenu.new({ text: 'App', items: await Promise.all(APP.map(system)) })]
  for (const title of titles) {
    const first = await Promise.all((SYSTEM[title] ?? []).map(system))
    const items = await own(title)
    if (first.length > 0 && items.length > 0) first.push(await system('Separator'))
    submenus.push(await Submenu.new({ text: title, items: [...first, ...items] }))
  }
  await (await Menu.new({ items: submenus })).setAsAppMenu()

  // `enabled()` is read again when the window gets focus and after what may have run a command.
  const later = (): void => void setTimeout(refresh)
  window.addEventListener('keyup', later, true)
  window.addEventListener('click', later, true)
  await getCurrentWindow().onFocusChanged(({ payload: focused }) => {
    if (focused) refresh()
  })
}
