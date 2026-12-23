---
name: PanelRail
use when: 'a screen with its own frame keeps several tools one at a time beside a centred surface (a room''s table, a canvas), each behind an icon'
never when: 'the screen sits in `AppShell` or a page has one inspector (`PageAside`), the panel shows a record (`Peek`, `Dock`)'
instead: [PageAside, Dock, Peek]
subpath: basalt-ui/page
peers: []
slots: [panel-rail, panel-rail-badge, panel-rail-close, panel-rail-marker, panel-rail-panel, panel-rail-strip, panel-rail-title]
---

# PanelRail

The frame of a screen with a rail: an icon strip at the end edge, one panel at a time beside it,
and the screen between. A panel is 400 px wide; a handle on its start edge takes it from 320 to
560 px (arrows, Home, End; Enter or a double click resets), always leaving the screen 720 px, and
the device remembers the width. From a room of 1280 px the panel pushes the screen, which is laid
out once at its new width and slides there on the standard spring while the panel slides in from
the rail; below it the panel floats over the screen. Under reduced motion the panel only fades.
The marker slides between the buttons, a switch cross-fades the content and starts it at its top,
and Escape inside the panel closes it, back to its button (in a field the first Escape only leaves
the field). Below the `medium` size class there is no rail and the open panel is a bottom sheet.
The page scrolls; the rail and the panel stay in the window. The screen's bar goes in `header`,
which sticks: the panel is the window less the bar, so its body ends at the window's edge and
never lies under it. Open panels from elsewhere through the same handle (`useControl(state)`).
What loads before the first paint is the frame: the bar, the screen, the strip's column and the
panel's box. The buttons, the panel's header, handle and body and the phone's sheet are chunks that
follow it, so `panels` may be `[]` first: a remembered panel does not slide in when the list
arrives. A chunk that does not arrive leaves its place empty and reaches `onPartFailure`. The row around the screen sets `--basalt-rail-top` (the bar's height) and
`--basalt-rail-h` (the window less the bar), so `children` never measures the bar again. Stable
hooks: `RailPanel.buttonAttributes` and the `data-slot`s `panel-rail-strip`, `panel-rail-panel`,
`panel-rail-title`, `panel-rail-close` and `panel-rail-badge`.
Its named consumer is the free-planning-poker room.

## Signature

```ts
PanelRail({ panels, state, header, children, present, onEscape, onPartFailure, "aria-label": name, }: PanelRailProps): ReactElement
  panels: readonly RailPanel[]
  state: PanelRailState
  aria-label: string
  header?: ReactNode  // The screen's own top bar
  children: ReactNode  // The screen beside the rail: a centred surface (a table, a canvas), which slides as a panel pushes it
  present?: OverlayPresent  // `auto` draws no rail below the `medium` size class and hands the open panel to a bottom sheet (the app brings the phone's own controls); `popup` (the rail) and `sheet` force one, for an app with its own break
  onEscape?: () => void  // Escape inside the panel calls this and the panel stays; without it Escape closes the panel
  onPartFailure?: (error: unknown) => void  // A chunk the rail needs did not arrive (the strip's buttons, the panel's content or the phone's sheet), so its place stays empty: say so and offer a reload, which a browser may need before it fetches the file again
```

`PanelRailProps`, `PanelRailState`, `RailPanel` import from `basalt-ui/page`: `import type { PanelRailProps, PanelRailState, RailPanel } from 'basalt-ui/page'`.

## Example

```tsx
const state = prefs.field.panel // field.string('', { url: false, persist: true })

<PanelRail
  aria-label="Panels"
  header={<RoomBar />}
  state={state}
  panels={[
    { id: 'people', label: 'People', icon: Users, shortcut: 'P', badge: 3, render: () => <People /> },
    { id: 'topics', label: 'Topics', icon: ListTodo, render: () => <Topics /> },
  ]}
>
  <Table />
</PanelRail>
```
