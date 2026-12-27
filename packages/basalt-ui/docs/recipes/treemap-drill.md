---
name: treemap-drill
use-when: a treemap opens a group over its own parts, with a breadcrumb and each part split into two shares
---

`Treemap` can open a group over its own parts when your app holds the open group and composes the levels. It keeps no zoom or breadcrumb, and tiles that keep their `id` glide into the new layout. A press on any tile opens its group; group headers are not pressable. Each tile has one fill, so show a share of a part as its own tile with a named state: solid against pale. Stripes are not drawn, so a label keeps a flat ground to read on.

```tsx
import { Treemap } from 'basalt-ui/charts'
import type { TreemapState } from 'basalt-ui/charts'
import { Button } from 'basalt-ui/ui/button'
import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'

export type Share = { group: string; part: string; open: boolean; size: number }

const STATES: TreemapState<'closed' | 'open'>[] = [
  { key: 'closed', label: 'Closed', tone: 'good' },
  { key: 'open', label: 'Open', tone: 'good', fillOpacity: 0.4 },
]
const ALL = 'All'
const idOf = (d: Share) => `${d.group}/${d.part}/${d.open}`
const sizeOf = (d: Share) => d.size
const stateOf = (d: Share) => (d.open ? 'open' : 'closed')
const byGroup = { parent: (d: Share) => d.group, name: (d: Share) => d.part }
const byPart = { parent: (d: Share) => d.part, name: (d: Share) => (d.open ? 'Open' : 'Closed') }

/** Groups over their parts; a press opens one group, each of its parts split into its two shares. */
export function DrillMap({ data }: { data: readonly Share[] }): ReactElement {
  const [group, setGroup] = useState<string | null>(null)
  const shown = useMemo(
    () => data.filter((d) => group === null || d.group === group),
    [data, group],
  )
  const drill = useMemo(
    () => ({ selected: null, onSelect: (d: Share | null) => d && setGroup(d.group) }),
    [],
  )
  return (
    <div className="flex flex-col gap-2">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
        <Button variant="ghost" disabled={group === null} onClick={() => setGroup(null)}>
          {ALL}
        </Button>
        {group !== null && <span aria-current="page">/ {group}</span>}
      </nav>
      <Treemap
        label="Size by group and part"
        data={shown}
        id={idOf}
        {...(group === null ? byGroup : byPart)}
        value={sizeOf}
        states={STATES}
        getState={stateOf}
        selection={group === null ? drill : undefined}
      />
    </div>
  )
}
```
