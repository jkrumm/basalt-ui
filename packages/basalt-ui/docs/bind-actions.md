---
name: bindActions
use when: 'a place takes actions on no record (`CommandPalette actions`) and you hold a record''s list'
never when: 'the place takes the record itself (a table''s row actions, `ActionFoot`)'
instead: [ActionFoot]
subpath: basalt-ui
peers: []
slots: []
---

# bindActions

A record's actions as actions on no record, its `enabled` reason and `confirm` kept, so one menu
draws them beside the standard items and the palette takes them as its acts.

## Signature

```ts
bindActions<R>(actions: readonly Action<R>[], record: R): Action[]
```

`Action` import from `basalt-ui`: `import type { Action } from 'basalt-ui'`.

## Example

```tsx
<CommandPalette actions={{ label: 'This change', actions: bindActions(acts, change) }} />
```
