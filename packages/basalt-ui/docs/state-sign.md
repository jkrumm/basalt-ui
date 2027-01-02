---
name: StateSign
use when: 'An app''s own list draws the state of a thing the rail''s list shows too.'
never when: 'The rows are the rail''s own: a `RailListRow` takes `state`.'
instead: [Status]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: []
---

# StateSign

One state's sign, 14 px, in its shape and ink, named for a screen reader.

## Signature

```ts
StateSign({ state }: StateSignProps): ReactElement
  state: RailListRowState
```

`RailListRowState`, `StateSignProps` import from `basalt-ui/shell`: `import type { RailListRowState, StateSignProps } from 'basalt-ui/shell'`.

## Example

```tsx
<StateSign state="asks" />
```
