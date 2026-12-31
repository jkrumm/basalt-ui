---
name: toMenuTemplate
use when: 'the app runs in a native shell (Tauri) whose menu bar should list the commands of the app'
never when: 'the app is web only (the palette is the menu)'
instead: [CommandPalette]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: []
---

# toMenuTemplate

Turns a command set into a native-menu template: plain, JSON-safe data with no function in it.
In the flat form only a command with a chord can be in a menu, because the chord is what the host
dispatches; an `order` that names an unknown id or one without a chord throws. A native menu cannot
name the plus key, so the flat form leaves such a command out, and an `order` naming it throws. With
`menus` it returns submenus, and any command can be an item (a plus-key one without accelerator); an
unknown id throws.

## Signature

```ts
toMenuTemplate<T extends CommandMap>(commands: CommandSet<T>, options?: MenuTemplateOptions<T> & { menus?: never; }): MenuTemplate
  commands: Readonly<T>  // The declared commands, as written
  entries: readonly CommandEntry[]  // Built-ins first, then the declared commands in declaration order
  bind: (actions: Partial<ShellActions>) => () => void  // Binds built-ins to the mounted shell
```

`CommandMap`, `CommandSet` import from `basalt-ui/shell`: `import type { CommandMap, CommandSet } from 'basalt-ui/shell'`.

## Example

```tsx
const menus = toMenuTemplate(COMMANDS, { menus: { File: ['file.save', '-', 'file.export'] } })
```

## Example

```tsx
const template = toMenuTemplate(COMMANDS, { order: ['file.save', '-', 'shell.toggle-rail'] })
await invoke('set_menu', { template })
```
