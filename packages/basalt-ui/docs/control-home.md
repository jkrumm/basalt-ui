---
name: ControlHome
use when: 'you place controls in a surface that is not a slot of a composite (an aside, a sheet, a toolbar)'
never when: 'you want a different look for one control: the home decides the look, never a prop'
instead: [filterSlot, FilterSet]
subpath: basalt-ui/controls
peers: []
slots: []
---

# ControlHome

Hosts controls and gives them the presentation of its `home`. A `FilterSet` or a `filterSlot`
inside reads it; with no home around, a control is a `pill`. A home with nothing to draw renders
nothing, so an empty slot leaves no gap. A control that sends a request and holds no stored value
(an absolute volume sent on release) goes in `home="command"`: it is named by its own label, and
the app owns the shown value (the reported one, or the pick until the request answers). A view
switch inside your own toolbar goes in `home="view-mode"`, a per-row control in `home="cell"`
and a card picker in the page body in `home="picker"`.

## Signature

```ts
ControlHome({ home, children }: ControlHomeProps): ReactElement | null
  home: HomeName
  children?: ReactNode
```

`ControlHomeProps` import from `basalt-ui/controls`: `import type { ControlHomeProps } from 'basalt-ui/controls'`.

## Example

```tsx
<ControlHome home="aside">{filterSlot([spec(overview.field.q, 'Search')]).render()}</ControlHome>
```
