---
name: runMenuCommand
use when: 'a native menu built in the webview reports a pick'
never when: 'a key or the palette triggers the command: both already apply the rule'
instead: [CommandPalette]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: []
---

# runMenuCommand

Runs the command of a picked menu item, by the rule a typed chord follows, read at the moment of
the pick: `enabled()` holds, focus is inside its `area` (or it has none), and under an open
`AlertDialog` only a command of an area holding focus inside that dialog runs. Resolves `false`
and does nothing when the pick is refused or the id is unknown, else `true` once `run` settled.

## Signature

```ts
runMenuCommand<T extends CommandMap>(commands: CommandSet<T>, id: string): Promise<boolean>
  commands: Readonly<T>  // The declared commands, as written
  entries: readonly CommandEntry[]  // Built-ins first, then the declared commands in declaration order
  bind: (actions: Partial<ShellActions>) => () => void  // Binds built-ins to the mounted shell
```

`CommandMap`, `CommandSet` import from `basalt-ui/shell`: `import type { CommandMap, CommandSet } from 'basalt-ui/shell'`.

## Example

```tsx
await MenuItem.new({ text: item.label, action: () => void runMenuCommand(COMMANDS, item.id) })
```
