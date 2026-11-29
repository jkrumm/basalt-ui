/**
 * Compile-time proof of the frame caps (reach-frame): a head holds one to three actions and one or two
 * controls, a footer two facts or one status line. Checked by `tsc --noEmit`; nothing here runs.
 */
import type { ReactElement } from 'react'
import { filterSlot } from '../controls/filter-slot'
import type { FilterSpec } from '../controls/contract'
import type { FrameFooter, HeadAction, HeadActions, HeadControls } from '../core/phase'
import { DataPanel } from './data-panel'
import { StatCard } from './stat-card'

declare const range: FilterSpec<string, 'widget'>
declare const action: HeadAction

const one = filterSlot([range])
const two = filterSlot([range, range])
const three = filterSlot([range, range, range])

export const oneControl: HeadControls = one
export const twoControls: HeadControls = two
// @ts-expect-error a third header control does not compile: the toolbar takes it
export const threeControls: HeadControls = three

export const threeActions: HeadActions = [action, action, action]
// @ts-expect-error a fourth header action does not compile: the menu takes it
export const fourActions: HeadActions = [action, action, action, action]

export const twoFacts: FrameFooter = [
  { label: 'Open', value: 1 },
  { label: 'Merged', value: 2 },
]
export const line: FrameFooter = {
  line: ['Showing 18 of 18', '2 muted'],
  end: { label: 'Evaluated', value: '14:20' },
}
export const threeFacts: FrameFooter = [
  { label: 'Open', value: 1 },
  { label: 'Merged', value: 2 },
  // @ts-expect-error a third footer fact does not compile
  { label: 'Closed', value: 3 },
]

export const panel = (): ReactElement => (
  <DataPanel
    title="SLOs"
    controls={two}
    actions={[action, action, action]}
    bodySize={{ rows: 4 }}
    body={() => null}
  />
)

export const panelThreeControls = (): ReactElement => (
  // @ts-expect-error a DataPanel head with three controls does not compile
  <DataPanel title="SLOs" controls={three} bodySize={{ rows: 4 }} body={() => null} />
)

export const cardFourActions = (): ReactElement => (
  // @ts-expect-error a StatCard head with four actions does not compile
  <StatCard title="Spend" value={1} actions={[action, action, action, action]} />
)
