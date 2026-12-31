---
name: RunButton
use when: 'a press sends a command that takes seconds'
never when: 'the press is local and instant (use `Button`), or it submits a form (use the form''s submit)'
instead: [Button]
subpath: basalt-ui/page
peers: []
slots: []
---

# RunButton

A button that starts a task on a queue and is busy until that task's latest run has ended. Its
`data-action` is the latest run's phase, `idle` before the first. Where the outcome shows is
`RunList`'s job.

## Signature

```ts
RunButton<D = unknown>({ queue, task, repeatable, onClick, loading, ...props }: RunButtonProps<D>): ReactElement
  // either aria-label + shape, shape or neither
  children?: ReactNode
  onClick?: MouseEventHandler<HTMLButtonElement>
  className?: string  // Layout only (`w-full`, `flex-1`, `mt-2`)
  size?: "key" | "sm" | "md" | "pad" | null
  variant?: "quiet" | "link" | "primary" | "secondary" | "ghost" | "danger" | null
  loading?: boolean  // Disables interaction, sets `aria-busy` and draws a spinner over the label; the label keeps its place (transparent, still the accessible name), so the button never changes width
  shape?: "default" | "icon" | "round"
  queue: RunQueue<D>
  task: RunTask<D>
  repeatable?: boolean  // Stays pressable while its runs are open: a remote key pressed three times in a row
  aria-label: string  [with shape="icon"]
```

`RunButtonProps`, `RunQueue`, `RunTask` import from `basalt-ui/page`: `import type { RunButtonProps, RunQueue, RunTask } from 'basalt-ui/page'`.

## Example

```tsx
<RunButton queue={commands} task={tvOn} variant="primary">TV on</RunButton>
```

## Example

```tsx
<RunButton queue={commands} task={volumeUp} repeatable>Volume up</RunButton>
```
