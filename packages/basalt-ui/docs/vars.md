---
name: vars
use when: 'you place a mark from state, such as a position or a length a class reads'
never when: 'the value is a design token or a fixed class'
instead: [cn]
subpath: basalt-ui
peers: []
slots: []
---

# vars

A `style` object of custom properties, typed: React's `CSSProperties` has no `--*` keys, so a bare
literal needs a cast. A class reads each one (`left-(--x)`), which is how a mark is placed from state;
the lint knows this call (`shadcn/no-inline-styles` takes it where it refuses a spread or a helper's
return), so write it at the prop: `style={vars({ '--x': x })}`. Only custom properties: a regular
property is a class.

## Signature

```ts
vars(properties: Readonly<Record<CustomProperty, string | number | undefined>>): CSSProperties
```

`CustomProperty` import from `basalt-ui`: `import type { CustomProperty } from 'basalt-ui'`.

## Example

```tsx
<span className="absolute left-(--x) top-(--y)" style={vars({ '--x': `${x}px`, '--y': `${y}px` })} />
```
