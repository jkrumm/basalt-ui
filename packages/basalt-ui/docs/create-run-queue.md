---
name: createRunQueue
use when: 'a command takes seconds and the reader must see it running, waiting behind another, done or failed'
never when: 'the call is instant or its result shows in the data itself (use a mutation and `notify`)'
instead: [notify, optimistic]
subpath: basalt-ui/page
peers: []
slots: []
---

# createRunQueue

Makes one queue of runs, usually one per app, at module level. Give it to `RunButton` and
`RunList`; read it in a control of your own with `useRuns`.

## Signature

```ts
createRunQueue<D = unknown>(): RunQueue<D>
  returns RunQueue:
    start(task: RunTask<D>): number
    dismiss(id: number): void
    runs(): readonly Run<D>[]
    subscribe(listener: () => void): () => void

  RunTask<D>:
    id: string  // Identity: every button of the same `id` shows the same latest run
    label: string  // The words the run list shows
    lanes?: readonly string[]  // The server queues the command holds; none means it waits for nothing
    run: () => Promise<void | RunResult<D>>
```

`Run`, `RunQueue`, `RunResult`, `RunTask` import from `basalt-ui/page`: `import type { Run, RunQueue, RunResult, RunTask } from 'basalt-ui/page'`.

## Example

```tsx
export const commands = createRunQueue()
commands.start({ id: 'tv-on', label: 'TV on', lanes: ['living-room'], run: () => post('/tv/on') })
```
