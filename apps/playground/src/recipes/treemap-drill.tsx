// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { Treemap } from 'basalt-ui/charts'
import type { TreemapState } from 'basalt-ui/charts'
import { Button } from 'basalt-ui/ui/button'
import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'

// #region recipe:treemap-drill
export type Share = { group: string; part: string; open: boolean; size: number }

const STATES: TreemapState<'closed' | 'open'>[] = [
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue: no basalt-ui gap
  { key: 'closed', label: 'Closed', tone: 'good' },
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue: no basalt-ui gap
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
      {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
        <Button variant="ghost" disabled={group === null} onClick={() => setGroup(null)}>
          {ALL}
        </Button>
        {group !== null && <span aria-current="page">/ {group}</span>}
      </nav>
      <Treemap
        // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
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
// #endregion
