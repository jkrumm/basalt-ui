# Panel core

The docking rules and the panel state that `PageAside`, `Dock` and `Peek` stand on, for an app that draws its own panel presentation. `PanelRail` (an icon rail with one panel at a time) is planned as a second presentation on this core; until it ships, a rail stays in its app.

| Export                | From               | Answers                                                      |
| --------------------- | ------------------ | ------------------------------------------------------------ |
| `SIZE_CLASSES`        | `basalt-ui/tokens` | the minimum width of `compact`, `medium` and `expanded`      |
| `useSizeClass`        | `basalt-ui/page`   | the class of the current viewport                            |
| `asideDockQuery`      | `basalt-ui/page`   | the media query that holds while there is room to dock       |
| `resolveAsideDocking` | `basalt-ui/page`   | docks or overlays, and the width to reserve                  |
| `widthStore`          | `basalt-ui/page`   | the width the reader dragged a panel kind to, on this device |

```tsx
import { asideDockQuery, resolveAsideDocking, useSizeClass, widthStore } from 'basalt-ui/page'

const rail = widthStore('rail')

function usePanelRail(open: boolean, navbarWidth: number) {
  const [stored] = rail.useValue()
  const width = stored ?? 400
  const roomToDock = useMediaQuery(asideDockQuery({ navbarWidth, asideWidth: width }))
  return resolveAsideDocking({
    claimed: true,
    folded: !open,
    sizeClass: useSizeClass(),
    roomToDock,
    asideWidth: width,
    asideRailWidth: 48,
  })
}
```

`useMediaQuery` is the app's own `matchMedia` subscription. Give a store a kind of your own: `dock`, `aside:*` and `peek:*` belong to the shipped panels.

The shell's aside region belongs to `PageAside`, one per page. A presentation of your own is laid out by your app.
