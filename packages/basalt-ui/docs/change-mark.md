---
name: ChangeMark
use when: 'one change (a ticket, a task, a run) appears in several parts of a page and the reader should follow it'
never when: 'the square stands for a count, a state per period or a health (use Meter, Waffle, MiniBars or Status)'
instead: [Waffle, Status, MiniBars]
subpath: basalt-ui/ui/change-mark
peers: []
slots: [change-mark]
---

# ChangeMark

One change as one square, the same in every place: solid grey shipped, solid ink at work, a full
outline can start, a dotted outline cannot yet, amber stuck, accent asks the reader. Hovering or focusing it names it and
lights every mark of the same `change` on the page. A row of a flat `RowList` joins the same light
with its `change`, a `DataTable` row with `getChangeId`, anything else (a bar, a node of a flow)
with `useChangeHover(change)`. The element carries `data-change` with that id, so the app
finds its mark to light it from elsewhere or to animate it from one place to the next.

## Props

### `ChangeMark`

```ts
ChangeMark({ change, label, state, render, className, onPointerEnter, onPointerLeave, onFocus, onBlur, ...props }: ChangeMarkProps): ReactElement
  change: string  // The change's id: every mark of one id lights together across the page
  label: string  // The change's name, shown on hover and read with the state
  state?: ChangeState
  render?: RenderProp  // The element to draw in place of the `button`: `<span />` inside a row that is itself a control
  className?: string  // Layout only (`mt-2`)
```

## `changeMarkVariants`

Part `change-mark`.

- `state`: `shipped`, `working`, `ready`, `blocked`, `stuck`, `asks` (default `working`)

## Slots

- `change-mark`
