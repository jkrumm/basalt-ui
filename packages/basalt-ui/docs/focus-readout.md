---
name: FocusReadout
use when: 'a chart or hand-drawn marks bind useChartFocus and the page prints the focused datum in a box that must not move'
never when: 'the fact is one line that fits a ChartCard figure''s period or a tooltip row (RichTooltip)'
instead: [ChartCard, Tooltip]
subpath: basalt-ui/cards
peers: []
slots: []
---

# FocusReadout

A fixed-height panel for the focused datum, in three sizes: `line` is a 40 px sentence in a two-line
clamp with no surface, `card` a 176 px card and `tall` a 256 px card (144 and 224 px of content inside the
default card edge) that adds a second column of rows; a `tall` meaning clips after six lines. A `rest` that is
a string reads in the muted ink at `card` and `tall`. The box shows `rest` while nothing is focused and `read(datum)` while one is, so it never grows,
shrinks or clips what sits under it. A `card` or `tall` reading is a name with a subtitle and status
chips, labelled figures, a sentence on what it means and a line "Do: action" with a hint. It never
renders `focus.live`: the owner of the marks renders that polite live region once, so the datum is not announced twice.

## Signature

```ts
FocusReadout<D>(props: FocusReadoutProps<D>): ReactElement
  // either size or neither
  focus: Focus<D>  // The `useChartFocus` handle (or any `readout` of the same shape) the marks are bound to
  rest: ReactNode  // What the box shows while nothing is focused
  label: string  // Names the region for assistive technology
  testId?: string
  size?: "line" | "tall" | "card"
  read: (d: D) => string | (d: D) => Reading
```

## Example

```tsx
const focus = useChartFocus(items, { announce: (i) => i.name })
<FocusReadout
  focus={focus}
  label="Selected service"
  rest="Point at a service."
  read={(i) => ({ title: i.name, status: [{ label: 'Late', tone: 'warn' }], meaning: i.why, action: i.fix })}
/>
```
