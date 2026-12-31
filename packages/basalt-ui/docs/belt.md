---
name: Belt
use when: 'items move through a fixed order of steps and the reader asks how many stand where, and which'
never when: 'the items are cards to move by hand (use Board), or only the counts matter (use Meter parts or Waffle)'
instead: [Meter, Waffle, Board]
subpath: basalt-ui/ui/belt
peers: []
slots: [belt]
---

# Belt

A way of stations, left to right: one well cut into arrows, each station with its name, its count
and one square per item (`ChangeMark`, so hovering one lights the same change elsewhere). The two
ends are wider, say what their count is made of (a part with an `href` links there) and hold squares
of their own. A station or an end can be `outlined`. A station and a square each take a press and a
menu; the belt is one tab stop, walked with the arrow keys, Home and End. Narrower than its `wide`
size the arrows become tiles and the ends rows.

## Props

### `Belt`

```ts
Belt({ "aria-label": label, start, stations, end, onStationPress, onItemPress, stationMenu, itemMenu, className, }: BeltProps): ReactElement
  aria-label: string
  start?: BeltEnd
  stations: readonly BeltStation[]
  end?: BeltEnd
  onStationPress?: ((station: string) => void)  // A press on a station or an end, by its id
  onItemPress?: ((item: string, station: string) => void)
  stationMenu?: ((station: string) => ReactNode)  // `MenuItem`s for a right click, long press or Shift+F10 on a station or an end
  itemMenu?: ((item: string, station: string) => ReactNode)  // `MenuItem`s for one square
  className?: string  // Layout only (`mt-2`)
```

## `beltVariants`

Part `belt`.

No variant axes.

## Slots

- `belt`
