---
name: Tabs
use when: 'the panels share one page and the reader switches between them in place'
never when: 'the choice changes the page (use InnerNav or a route), or it is a view switch of one figure (use Segmented)'
instead: [InnerNav, Segmented, ViewTabs]
subpath: basalt-ui/ui/tabs
peers: []
slots: [tabs, tabs-list, tabs-tab, tabs-panel]
---

# Tabs

Tabs on UI SDK: roving focus (ArrowLeft and ArrowRight in DOM order, Home and End), Enter or
Space activates (`activation="automatic"` selects on arrow focus), and the panel is linked by
`aria-controls`. Works with no provider and renders
no indicator script, so it is safe on a static page.
First load: a lazily imported `Tabs` row still adds to a Vite app's first load. Under `basalt()`
it adds about 6 kB gzip to an app that already loads a button and a status line, about 4.5 kB of
it from `basalt()`'s first-load chunk groups. Setting
`build.rolldownOptions.output.codeSplitting: true` drops the groups and leaves about 1 kB, but
the vendor chunks go too, and an app with many lazy routes then preloads many small files.

## Props

### `Tabs`

```ts
Tabs<Value = string>({ size, variant, activation, className, value, defaultValue, onValueChange, ...props }: TabsProps<Value>): ReactElement
  size?: "sm" | "md" | null
  className?: string  // Layout only (`w-full`, `mt-2`, `max-w-md`)
  variant?: Look  // `line` (default) is triggers on a hairline with a brand underline: tabs that sit over their panels
  value?: Value | null  // The shown tab, when you control it; `null` shows none
  defaultValue?: Value | null  // The tab shown first, when uncontrolled; without it the first enabled one
  onValueChange?: ((value: Value, details: Parameters<NonNullable<RootProps["onValueChange"]>>[1]) => void)  // Called when another tab is picked; `details.cancel()` keeps the old one
```

### `TabsList`

The row of triggers, on a hairline or (`variant="segment"`) in a tinted track. It scrolls sideways
when the triggers outgrow the page, so a narrow phone never widens the document.

```ts
TabsList({ className, onFocus, ...props }: TabsListProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`, `max-w-md`)
```

### `TabsTrigger`

One tab. The active tab takes the ink color and a brand underline, or the selected fill when the
list is vertical (`segment`: a raised face; `pill`: a tint inside a hairline); a
disabled tab stays reachable by the arrow keys (it cannot be activated), as the WAI-ARIA tabs pattern asks.
A `count` (capped by `max`), an `attention` tone and a `tone` dot draw the badge `PageBar`'s tabs draw, so a tab bar
inside a page matches the one in its band.
Context menu: with `actions` or `onCloseOthers`, a right click, a long press or Shift+F10 lists the
actions, then Open, on a link tab Open in new tab and Copy link, and Close others where
`onCloseOthers` is set. Without either prop the browser menu stays.

```ts
TabsTrigger(trigger: TabsTriggerProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`, `max-w-md`)
  value: unknown  // What `Tabs` reports and shows for this tab
  children?: ReactNode
  count?: number  // A count after the label, in muted tabular figures: how many records the panel holds
  max?: number  // A count above it reads `99+` (for 99); a screen reader still gets the full number
  attention?: boolean  // Draws the count in the bad tone: the tab that needs the reader (overdue, failed)
  tone?: Tone  // A dot in this tone before the label
  actions?: readonly Action[]  // What the tab offers: a right click, a long press and Shift+F10 on it list these, then Open (and, on a link tab, Open in new tab and Copy link)
  onCloseOthers?: (() => void)  // For tabs the reader closes: the menu offers Close others, which calls it
  menuTitle?: string  // A line heading that menu, wrapped: the whole name of a tab whose label is cut
```

### `TabsContent`

The panel of one tab. Only the active panel is mounted unless `keepMounted` is set, which keeps
the state of a form or a scroll position across tab switches.

```ts
TabsContent({ className, value, ...props }: TabsContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `mt-2`, `max-w-md`)
  value: unknown  // The `value` of the trigger this panel belongs to
```

## `tabsVariants`

Part `tabs`.

- `size`: `md`, `sm` (default `md`)

## Slots

- `tabs`, `data-name="tabs"`
- `tabs-list`, `data-name="tabs-list"`
- `tabs-tab`, `data-name="tabs-trigger"`
- `tabs-panel`, `data-name="tabs-content"`
