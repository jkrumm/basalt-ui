---
name: useLocalControl
use when: 'a control''s value lives as long as one dialog, sheet, popover or card and nothing outside it reads it'
never when: 'the value should survive a reload (use `persisted`), appear in a shared link (use a router field) or is another store''s (use `externalField`)'
instead: [externalField]
subpath: basalt-ui/controls
peers: []
slots: []
---

# useLocalControl

The handle of a value that lives in the calling component: it starts at `initial`, resets when the
component unmounts (a closed dialog) and is shared with nothing. Call it where a hook may be
called and pass the result to `FormField control=`.

## Signature

```ts
useLocalControl<T>(initial: T | (() => T)): LocalControl<T>
```

## Example

```tsx
const view = useLocalControl<'list' | 'grid'>('list')
<FormField label="Layout" control={view}>{(bind) => <Segmented {...bind} options={LAYOUTS} />}</FormField>
```

## Example

```tsx
const window = useLocalControl('24h', { key: 'window', kind: 'enum', options: WINDOWS })
<ChartCard title="Throughput" controls={filterSlot([spec(window, 'Window', { as: 'segmented' })])} chart={…} />
```
