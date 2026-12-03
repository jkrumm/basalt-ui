---
name: Collapsible
use when: 'one region hides and shows behind a trigger (advanced options)'
never when: 'several sections belong together (use Accordion), or the content must stay visible'
instead: [Accordion, Section]
subpath: basalt-ui/ui/collapsible
peers: []
slots: [collapsible, collapsible-trigger, collapsible-content]
---

# Collapsible

One show and hide region on Base UI, controlled with `open` or left to `defaultOpen`. Works with
no provider. For a list of sections that belong together use `Accordion`.

## Props

### `Collapsible`

```ts
Collapsible({ className, ...props }: CollapsibleProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
```

### `CollapsibleTrigger`

The button that toggles the region. It has no look of its own: it owns focus and the pointer-tier
hit floor, and the caller styles the content (or passes a `Button` through `render`). Base UI sets
its `aria-controls` only while the region is open, also with `keepMounted`: read `aria-expanded`.

```ts
CollapsibleTrigger({ className, ...props }: CollapsibleTriggerProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`)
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

- `collapsible`
- `collapsible-trigger`
- `collapsible-content`
