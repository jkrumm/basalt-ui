---
name: frameTabs
use when: 'a card''s body is one list split by a status the reader switches between (All, Exhausted, At risk)'
never when: 'the tabs switch the page (`ViewTabs`) or filter by several fields (the toolbar)'
subpath: basalt-ui/cards
peers: ['@base-ui/react']
slots: []
---

# frameTabs

Counted tabs for a frame's `tabs` region: the handle's options as line tabs, each with its count.
The handle keeps the state (URL first, as every control); `counts` is read per option, absent for
an option it does not name.

## Signature

```ts
frameTabs<T extends string>(handle: TabsHandle<T>, { label, counts }: { label: string; counts?: Partial<Record<T, number>> | undefined; }): FrameTabs
  key: string
  use: () => [T, (v: T) => void]
  options: readonly { readonly value: T; readonly label: string; }[]
```

`FrameTabs`, `TabsHandle` import from `basalt-ui/cards`: `import type { FrameTabs, TabsHandle } from 'basalt-ui/cards'`.

## Example

```tsx
tabs={frameTabs(slos.field.status, { label: 'Status', counts: { all: 18, exhausted: 5 } })}
```
