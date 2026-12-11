---
name: Tooltip
use when: 'an icon or a clipped value needs a one-line name on hover, focus or a long press'
never when: 'the content is interactive, longer than a line, or the only place a fact lives (use `Popover`)'
instead: [Popover, InfoHint]
subpath: basalt-ui/ui/tooltip
peers: []
slots: [tooltip, rich-tooltip]
---

# Tooltip

A short label on a trigger, on Base UI: it opens on hover after `delay` and on keyboard focus at
once, closes on Escape, blur or leave, and is always portalled above the page. The label is a
string and a visual aid only: it is not the trigger's accessible name, so an icon-only button
keeps its own `aria-label`. Works with no provider.

## Props

### `Tooltip`

```ts
Tooltip({ label, children, delay, closeDelay, side, align, sideOffset, className, open: controlled, onOpenChange, ...root }: TooltipProps): ReactElement
  label: string  // The text
  children: ReactElement<unknown, string | React.JSXElementConstructor<any>>  // The element the label names; it receives the hover and focus handlers
  delay?: number  // Milliseconds of hover before it opens
  closeDelay?: number  // Milliseconds before it closes once the pointer leaves
  className?: string  // Layout only (`max-w-sm`)
```

### `RichTooltip`

A title, one line and a shortcut on hover or keyboard focus, around a control that may own an
overlay of its own (a `Popover`, `Menu` or `Dialog` trigger). It takes no trigger role and adds no
control: it listens around its child and anchors to the element under the pointer or focus.
It opens after `delay` on hover and at once when Tab or an arrow brings focus; press, Escape, blur and leave
close it, and it stays closed while the child's panel is open or focus returns from it. Like
`Tooltip` it is a visual aid: never the control's accessible name (an icon-only button keeps its
own `aria-label`), never interactive, and nothing on touch, so no fact may live only there. The
popup is a chunk of its own, asked for on the first hover or focus, so a control drawn on first
paint does not load Base UI's Tooltip with it.

```ts
RichTooltip({ title, description, shortcut, children, delay, disabled, side, align, sideOffset, className, }: RichTooltipProps): ReactElement
  title: string  // What the control is, in a few words
  description?: string  // One line on what it does
  shortcut?: string  // The shortcut as a chord, drawn in the platform's order and glyphs: `I`, `Mod+Shift+P`, `g i`
  children: ReactElement<unknown, string | React.JSXElementConstructor<any>>  // The control, or anything that renders it: another overlay's root with its trigger is fine
  delay?: number  // Milliseconds of hover before it opens
  disabled?: boolean  // Never opens while set
  className?: string  // Layout only (`max-w-sm`), on the popup
```

## `tooltipVariants`

Part `tooltip`.

No variant axes.

## Slots

- `tooltip`
- `rich-tooltip`
