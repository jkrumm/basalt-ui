---
name: ConnectionIndicator
use when: 'a live surface shows whether its data is streaming, polling or cut off, in the end slot of the page bar'
never when: 'the verdict is about a record, not the connection (use `Status`)'
instead: [Status, RefreshButton]
subpath: basalt-ui/page
peers: []
slots: [connection-indicator, connection-indicator-acts, connection-indicator-detail]
---

# ConnectionIndicator

The state of the app's data connection: a glyph and a word (`Live`, `Polling`, `Reconnecting`,
`Offline`, `Signed out`), and a popover with the stream state, the age of the last event and the
age of the data. Below 840 px the word is read by assistive tech only (unless it is the only control
at a page bar's end) and each state keeps its own glyph (filled dot, ring, dashed ring, slashed circle, bang), so state is never color alone;
the hit area is 44 px on a coarse pointer. A polite live region announces a state change, not the
age ticking. `acts` adds buttons under the rows. Hidden on paper.

## Signature

```ts
ConnectionIndicator({ connection, acts, className, }: ConnectionIndicatorProps): ReactElement
  acts?: readonly ConnectionAct[]  // What the popover offers under its rows, in order; running one closes it
  connection: ConnectionView  // The live view: `useConnection()`
  className?: string  // Layout only (`ml-auto`, `shrink-0`)
```

`ConnectionView` import from `basalt-ui/data`: `import type { ConnectionView } from 'basalt-ui/data'`.

`ConnectionAct`, `ConnectionIndicatorProps` import from `basalt-ui/page`: `import type { ConnectionAct, ConnectionIndicatorProps } from 'basalt-ui/page'`.

## Example

```tsx
<ConnectionIndicator connection={useConnection()} />
<ConnectionIndicator connection={connection} acts={[{ label: 'Read again', run: refetch }]} />
```
