/**
 * `RowList` with a `size`: a fault, groups of changes at 32 px, two lines at 48, pictures at 72, the
 * empty line and the loading rows. `?fixture=3|60|600` sets how many changes the groups hold.
 */
import { useLingui } from '@lingui/react/macro'
import { useMemo } from 'react'
import type { ReactElement } from 'react'
import { RowList } from 'basalt-ui/cards'
import { Page, PageBar } from 'basalt-ui/page'
import type { ScenarioProps } from '../shot-state'
import { FLAT_ROWS } from '../../demo/untranslated'
import { changes, FAULT, PICTURE } from './records'
import { SlotRows } from './slot-rows'

const ACTIONS = [
  { id: 'next', label: FLAT_ROWS.actNext, run: () => {} },
  { id: 'stop', label: FLAT_ROWS.actStop, run: () => {} },
]

export function FlatRowsScenario({ shotState, fixture }: ScenarioProps): ReactElement {
  const { t } = useLingui()
  const count = Number(fixture ?? 60)
  const all = useMemo(() => changes(shotState === 'empty' ? 0 : count), [count, shotState])
  const phase = shotState === 'loading' ? 'loading' : undefined
  const third = Math.ceil(all.length / 3)
  return (
    <Page area="flat-rows">
      <PageBar title={t`Flat rows`} />
      <div className="flex flex-col gap-8 p-3">
        <RowList size={32} items={FAULT} />
        <RowList
          size={32}
          actions={ACTIONS}
          phase={phase}
          groups={[
            { label: FLAT_ROWS.groupBuilding, items: all.slice(0, third) },
            { label: FLAT_ROWS.groupChecking, items: all.slice(third, third * 2) },
            { label: FLAT_ROWS.groupAside, fold: 'closed', items: all.slice(third * 2) },
          ]}
        />
        <RowList size={48} items={all.slice(0, 3)} actions={ACTIONS} phase={phase} />
        <RowList
          size={72}
          items={all.slice(0, 3).map((item) => ({ ...item, picture: PICTURE }))}
          phase={phase}
        />
        <SlotRows />
        <RowList size={32} items={[]} empty={{ cause: FLAT_ROWS.empty }} />
        <RowList size={48} items={[]} phase="loading" bodyRows={2} />
      </div>
    </Page>
  )
}
