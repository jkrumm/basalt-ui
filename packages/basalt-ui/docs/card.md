---
name: Card
use when: 'a group of content needs a surface of its own in a hand-built layout'
never when: 'a part already frames the content (ChartCard, StatCard, Section), or the content is page text (no surface)'
instead: [ChartCard, StatCard, DataPanel]
subpath: basalt-ui/ui/card
peers: []
slots: [card, card-band, icon-tile, inset, card-phase, card-link]
---

# Card

The base card: a surface with a radius and a soft lit edge, no ring. Works with no provider; polymorphism only
through `render`. A card with a header band, a body and a footer is `Card flush` with `CardBand`
(or a header row of your own), an `Inset` and `CardFooter` (`basalt-ui/cards`); `CardLink` makes
the whole card one link. A card that is its parent's only child fills its height and is never
shorter than its content, so the cards of one grid row end on one line whatever wraps them;
`fill={false}` keeps the content height, for a card its parent centres. `edge="compact"` narrows the edge to 8 px at every
width, for a card around one control: with a 56 px key it is 72 px high. `pane` makes the card a
region of a split instead of a card on the page: the same fill with no radius and no edge, filling the
height of its box, for a `ResizablePanel` or a column flush with the page edges. Give it `flush`, a
`CardBand` as its head and a `ScrollArea` as its body, which needs no class to scroll.

## Props

### `Card`

```ts
Card({ flush, pane, edge, fill, className, render, ref, ...props }: CardProps): ReactElement
  flush?: boolean | null
  pane?: boolean | null
  edge?: "default" | "compact" | null
  className?: string  // Layout only (`w-full`, `col-span-2`, `mt-4`)
  fill?: boolean  // Whether a card that is its parent's only child takes the parent's height
  render?: RenderProp  // The element to draw in place of the `div`, or a function of the card's props
```

### `Inset`

A recessed region of a flush card: one surface step down, inside the card's gutter
(`--basalt-card-gutter`, 4 px), with the concentric inset radius, so the shell shows as a frame around
it. Its content still starts on the shared left edge (`--basalt-card-edge`) the bands use. The last
inset of a card keeps the gutter below it too.

```ts
Inset({ className, ...props }: PartProps<"div">): ReactElement
  className?: string  // Layout only (`w-full`, `col-span-2`, `mt-4`)
```

### `IconTile`

The neutral tile behind a band icon. It has no tone: color belongs to a verdict, not to a card.

```ts
IconTile({ className, ...props }: PartProps<"span">): ReactElement
  className?: string  // Layout only (`w-full`, `col-span-2`, `mt-4`)
```

### `CardBand`

The head every frame shares, for a hand-built card: the icon tile, the title with its definition
glyph and badge, a subtitle of facts, up to three actions, up to two controls and the menu, on the
card's left edge. `StatCard`, `ChartCard` and `DataPanel` draw this same part, so a hand-built frame
reads as a shipped one. Data only: no node, no class. The title is one line that ends in an ellipsis;
`wrap` lets a title that is a sentence take as many lines as it needs. The `info` glyph, the menu
and the actions load as a chunk of their own, so a head without them ships none of their code.

```ts
CardBand(props: CardBandProps): ReactElement
  info?: string | readonly InfoEntry[]  // The definition behind the glyph: a string, or one paragraph per entry (a definition, its parts, its context); an entry may end with a link
  icon?: IconComponent
  subtitle?: FrameFacts  // A context line under the title: a string, or facts joined by the separator dot
  headingLevel?: 2 | 3 | 4  // The title is a heading of this level: `3` by default; a card under a section titled `h2` keeps `3`, one under an `h3` takes `4`
  badge?: FrameBadge  // The chip beside the title
  title: string
  actions?: HeadActions  // One to three header buttons, toggles or a check menu; a fourth does not compile
  controls?: HeadControls  // One or two controls; a third does not compile
  menu?: CardMenuEntries  // The card's menu: two or more actions
  contextMenu?: boolean  // Whether a right click, a long press or Shift+F10 on the card opens its menu at the pointer
  wrap?: boolean  // The title wraps onto further lines instead of ending in an ellipsis: set it where the title is a sentence
  titleHref?: LinkHref  // The title is a link to this target, and the words stay the title
```

### `CardLink`

The stretched link of a hand-built card: one transparent link over the whole card, named by
`label`, with its focus ring inside the edge, and the card fills with the hover color. Place it as a direct child of `Card`, first. It
covers the card's content, a `CardPhase` body included; a second target after it (a link, a
button) needs `relative z-1` to sit above it; `CardBand`'s actions and menu already do.

```ts
CardLink({ href, label, className }: CardLinkProps): ReactElement
  href: LinkHref
  label: string  // The link's accessible name, usually the card's title
  className?: string  // Layout only
```

### `CardPhase`

Renders the phase for every frame: the skeleton, the error arm, the empty arm and the stale line
around the body, inside one box. A throwing box slot renders the error arm and leaves the
neighbouring cards alone; Retry runs the slot again. Frames given one `retry` function (one query
result, one `Phase`) draw Retry once, on the first frame to mount; the others show their message and say where Retry is (`Retry is on “Revenue”.`).
`empty` follows the one rule of every frame (`settledEmpty`): with a query of array data it holds
once the settled array is empty, so there it can be passed unconditionally; rows the page derived,
or a query of object data, say so with `when`.

```ts
CardPhase({ phase, empty, height, skeleton, children, arms, staleLine, className, style, label, }: CardPhaseProps): ReactElement
  phase?: Phase | QueryStateLike
  empty?: Empty | null
  height?: number | "fill"  // The box height the body gets and every other phase holds; `fill` takes the card's remainder
  skeleton?: ReactElement<unknown, string | JSXElementConstructor<any>> | { rows: number; } | { height: number; } | { bars: readonly { width?: number; height?: number; }[]; }  // The loading shape, at the final box
  label?: string  // The noun the error arm names: "Could not load <label>" (a capitalised one quoted)
  children: ReactNode | BoxSlot  // The body
  arms?: Arms  // How the empty and error arms sit: `stack` (default) centres them in a box at least 96 px tall; `line` draws each as one row on the card's left edge, for a box as short as one figure row
  staleLine?: "body" | "corner"  // `corner` (default) draws the stale line over the body's top-right corner; `body` leaves it to the body, which places it in its own flow (the stat card's figure row)
  className?: string
  style?: CSSProperties  // Replaces the inline `height` a numeric `height` sets, for a height CSS decides (a calc on a token)
```

## `cardVariants`

Part `card`.

- `flush`: `true`, `false` (default `false`)
- `pane`: `true`, `false` (default `false`)
- `edge`: `default`, `compact` (default `default`)

## Slots

- `card`
- `card-band`
- `icon-tile`
- `inset`
- `card-phase`
- `card-link`
