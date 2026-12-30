---
name: Tooltip
use when: 'an icon or a clipped value needs a one-line name on hover, focus or a long press'
never when: 'the content is interactive, longer than a line, or the only place a fact lives (use `Popover`)'
instead: [Popover, InfoHint]
subpath: basalt-ui/ui/tooltip
peers: []
slots: [tooltip-content, rich-tooltip]
---

# Tooltip

A short label on a trigger, on UI SDK: it opens on hover after `delay` and on keyboard focus at
once, closes on Escape, blur, press or leave, and opens in the top layer above the page. A context
menu opened on the trigger closes it until the pointer leaves or focus returns. While
another tooltip is open, or was a moment ago, the next opens at once. The label is a string and a
visual aid: an icon-only button keeps its own `aria-label` as its name, and the open label
describes a trigger named otherwise. Works with no provider.

## Props

### `Tooltip`

```ts
Tooltip({ label, children, delay, closeDelay, side, align, sideOffset, className, open: controlled, onOpenChange, ...root }: TooltipProps): ReactElement
  open?: boolean  // Holds it open or closed; `undefined` leaves it to hover, focus and touch
  label: string  // The text
  children: ReactElement<unknown, string | JSXElementConstructor<any>>  // The element the label names; it receives the hover and focus handlers
  delay?: number  // Milliseconds of hover before it opens
  closeDelay?: number  // Milliseconds before it closes once the pointer leaves
  className?: string  // Layout only (`max-w-sm`)
```

### `RichTooltip`

A title, one line, a shortcut and an optional body of facts on hover or keyboard focus, around a control that may own an
overlay of its own (a `Popover`, `Menu` or `Dialog` trigger). It takes no trigger role and adds no
control: it listens around its child and anchors to the element under the pointer or focus.
It opens after `delay` on hover and at once (or after `focusDelay`) when Tab or an arrow brings focus; press,
Escape, blur, leave and a context menu opening on the child close it, and it stays closed while the child's panel is open or focus returns from it. Like
`Tooltip` it is a visual aid: never the control's accessible name (an icon-only button keeps its
own `aria-label`), never interactive, and nothing on touch, so no fact may live only there. The
popup is a chunk of its own, asked for on the first hover or focus, so a control drawn on first
paint does not load UI SDK's Tooltip with it. The `body` shows on hover and on keyboard focus and never on touch, and a screen reader does not
get it (the popup does not name or describe the control), so every fact in it also sits somewhere
a phone and a screen reader reach (a table, a card, a sheet). The child must be an HTML element a
pointer can rest on: one drawn inside an SVG is out of reach because the wrapper is a span, so
use a readout panel there. A child that is not a control takes `tabIndex={0}` and its own
`aria-label` for focus to reach it. The popup is 20 rem wide at most; `className="max-w-sm"`
(layout only) widens it for a table of rows.

```ts
RichTooltip({ title, description, body, shortcut, children, delay, focusDelay, disabled, side, align, sideOffset, className, }: RichTooltipProps): ReactElement
  title: string  // What the control is, in a few words
  description?: string  // One line on what it does
  body?: ReactNode  // Rows of facts under the title and line
  shortcut?: string  // The shortcut as a chord, drawn in the platform's order and glyphs: `I`, `Mod+Shift+P`, `g i`
  children: ReactElement<unknown, string | JSXElementConstructor<any>>  // The control, or anything that renders it: another overlay's root with its trigger is fine
  delay?: number  // Milliseconds of hover before it opens
  focusDelay?: number  // Milliseconds after keyboard focus arrives before it opens
  disabled?: boolean  // Never opens while set
  className?: string  // Layout only (`max-w-sm`), on the popup
```

## `tooltipVariants`

Part `tooltip`.

No variant axes.

## Slots

- `tooltip-content`, `data-name="tooltip"`
- `rich-tooltip`, `data-name="rich-tooltip"`
