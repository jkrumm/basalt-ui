---
name: Accordion
use when: 'several sections belong together and the reader opens the ones they need'
never when: 'one region alone (use Collapsible), or the content must stay visible (use Section)'
instead: [Collapsible, Section]
subpath: basalt-ui/ui/accordion
peers: []
slots: [accordion, accordion-item, accordion-trigger, accordion-panel]
---

# Accordion

A stack of disclosure sections on UI SDK: one trigger per item, one item open at a time unless
`multiple` is set. Works with no provider.

## Props

### `Accordion`

```ts
Accordion<Value = unknown>({ className, value, defaultValue, onValueChange, ...props }: AccordionProps<Value>): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-md`, `mt-4`)
  value?: readonly Value[]  // The open items, when you control them
  defaultValue?: readonly Value[]  // The items open first, when uncontrolled
  onValueChange?: ((value: Value[], details: Parameters<NonNullable<RootProps["onValueChange"]>>[1]) => void)  // Called with the items to be open; `details.cancel()` keeps the old ones
```

### `AccordionItem`

One section: a trigger and its panel, closed from the next section by a hairline.

```ts
AccordionItem({ className, value, ...props }: AccordionItemProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-md`, `mt-4`)
  value?: unknown  // What `Accordion` reports and opens for this item; without it a generated id
```

### `AccordionTrigger`

The button that opens an item, inside the item's heading. The chevron turns while the panel is
open. A coarse pointer lifts the row to the 44 px floor.

```ts
AccordionTrigger({ className, children, onClick, ...props }: AccordionTriggerProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-md`, `mt-4`)
  children?: ReactNode
```

### `AccordionContent`

The panel of an item. It animates its height from the measured content and skips the animation
under reduced motion. `hiddenUntilFound` and `keepMounted` can be set here per item, or once on
`Accordion`.

```ts
AccordionContent({ className, children, ...props }: AccordionContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-md`, `mt-4`)
  children?: ReactNode
```

## Slots

- `accordion`, `data-name="accordion"`
- `accordion-item`, `data-name="accordion-item"`
- `accordion-trigger`, `data-name="accordion-trigger"`
- `accordion-panel`, `data-name="accordion-content"`
