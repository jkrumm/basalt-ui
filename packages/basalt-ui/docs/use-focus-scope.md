---
name: useFocusScope
use when: 'a chart shares its focus with a table or a long list, so a hover must not render the page'
never when: 'the page itself reads the readout and has no long list (`useChartFocus(items, options)` is one call)'
subpath: basalt-ui/charts
peers: ['@tanstack/charts', d3-scale]
slots: []
---

# useFocusScope

The focus scope over `items`, in reading order (the order arrow keys step): the store a page creates
and hands to every part that shares the focus (`focus={scope}`), without subscribing the page. A hover
then renders only the parts that read it: the chart host, and the card that calls
`useChartFocus(scope)` for its readout. The table's rows and the lists' rows are painted by the store.

## Signature

```ts
useFocusScope<D>(settled: readonly D[] | undefined, options: ChartFocusOptions<D>): FocusScope<D>
```

`ChartFocusOptions`, `FocusScope` import from `basalt-ui/charts`: `import type { ChartFocusOptions, FocusScope } from 'basalt-ui/charts'`.
