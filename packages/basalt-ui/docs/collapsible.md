---
name: Collapsible
use when: 'one region hides and shows behind a trigger (advanced options)'
never when: 'several sections belong together (use Accordion), or the content must stay visible'
instead: [Accordion, Section]
subpath: basalt-ui/ui/collapsible
peers: []
slots: [collapsible, collapsible-trigger, collapsible-panel]
---

# Collapsible

One show and hide region on UI SDK, controlled with `open` or left to `defaultOpen`. Works with
no provider. For a list of sections that belong together use `Accordion`.

## Props

### `Collapsible`

```ts
Collapsible({ className, ...props }: CollapsibleProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

### `CollapsibleTrigger`

The button that toggles the region. `variant="row"` is the disclosure row ("show the rest"): full
width, a chevron that turns while the region is open, and a label that wraps inside a narrow card,
so never pass it a `Button`, whose label stays on one line. Without a variant it has no look of its
own: it owns focus and the pointer-tier hit floor, and its content (or a `Button` through
`render`) brings the look. It sets `aria-controls` only while the region is in the page: read
`aria-expanded`.

```ts
CollapsibleTrigger({ variant, className, disabled, onClick, ...props }: CollapsibleTriggerProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
  variant?: "row"  // `row` is the disclosure row; without it the trigger has no look
  children?: ReactNode
```

### `CollapsibleContent`

The region. It animates its height from the measured content and skips the animation under
reduced motion. It clips only while closed or moving, so an open region shows a focus ring, a
shadow or a tooltip that reaches past its edge. `hiddenUntilFound` lets the browser's find in page open it on a match;
`keepMounted` keeps it in the DOM while closed so inner state survives.

```ts
CollapsibleContent({ className, ...props }: CollapsibleContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

## Slots

- `collapsible`, `data-name="collapsible"`
- `collapsible-trigger`, `data-name="collapsible-trigger"`
- `collapsible-panel`, `data-name="collapsible-content"`
