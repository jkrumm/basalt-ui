---
name: ActionFoot
use when: 'a panel offers the same acts as the record''s row menu and the palette'
never when: 'the footer holds a form''s buttons: pass them as `footer` as they are'
instead: [FormFooter]
subpath: basalt-ui/page
peers: []
slots: [action-foot]
---

# ActionFoot

The foot of a record's panel (`Peek footer`, `Dock footer`): one main button for the first act and
a "..." menu with the rest, past seven under More. A main act that cannot be done now stays, grey,
with its reason under it;
its `note` stands there otherwise, and `toChat` puts the sign on the button.

## Signature

```ts
ActionFoot<R = void>(props: ActionFootProps<R>): ReactElement | null
  actions: readonly Action<R>[]  // The record's acts, in their one order: the first is the foot's main button
  record?: R
```

`Action` import from `basalt-ui/cards`: `import type { Action } from 'basalt-ui/cards'`.

`ActionFootProps` import from `basalt-ui/page`: `import type { ActionFootProps } from 'basalt-ui/page'`.

## Example

```tsx
<Peek title={title} onClose={close} footer={<ActionFoot actions={acts} record={change} />} />
```
