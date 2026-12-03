---
name: useRuns
use when: 'a part of your own follows a queue''s runs'
never when: 'a button or a list is enough (use `RunButton`, `RunList`)'
instead: [RunButton, RunList]
subpath: basalt-ui/page
peers: []
slots: []
---

# useRuns

The queue's runs, newest first, re-read on every change. For a control that is not a button: a
slider that holds the picked value until its command has answered.

## Signature

```ts
useRuns<D>(queue: RunQueue<D>): readonly Run<D>[]
  start: (task: RunTask<D>) => number  // Calls the task now and returns the run's id
  dismiss: (id: number) => void  // Removes a finished run
  runs: () => readonly Run<D>[]  // Newest first; stable until something changes
  subscribe: (listener: () => void) => () => void
```

`Run`, `RunQueue`, `RunTask` import from `basalt-ui/page`: `import type { Run, RunQueue, RunTask } from 'basalt-ui/page'`.

## Example

```tsx
const pending = useRuns(commands).find((run) => run.task === 'volume')
```
