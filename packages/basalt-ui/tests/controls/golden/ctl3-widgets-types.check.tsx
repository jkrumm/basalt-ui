/**
 * Type-level proof for widget scope, compiled by the package `tsc` and never run. Each
 * `@ts-expect-error` must error (an unused one is TS2578); unmarked lines must compile.
 */
import { defineControls } from '../../../src/router/controls/define'
import { field } from '../../../src/router/controls/field'
import type { WidgetHandle } from '../../../src/router/controls/widgets'
import { filterSlot } from '../../../src/controls/filter-slot'
import { spec } from '../../../src/controls/spec'
import type { ControlsSlot } from '../../../src/core/ports'
import type { ChartCardProps } from '../../../src/charts/contract'
import type { DataPanelProps, StatCardProps } from '../../../src/cards/contract'

const globals = defineControls({
  id: 'ctl3-types-globals',
  scope: 'global',
  fields: {
    range: field.enum(['1h', '24h', '7d'], '24h'),
    regions: field.multi(['eu', 'us'], []),
    window: field.range({ presets: ['24h', '7d'], fallback: '24h', custom: true }),
    n: field.number({ fallback: 1 }),
  },
})

const ok = defineControls({
  id: 'ctl3-types-ok',
  scope: 'page',
  fields: {},
  widgets: {
    latency: { range: globals.field.range, n: globals.field.n },
    errors: { range: globals.field.range },
  },
})

// The widget handle is typed by the bound field, and its link writes the `w.` key.
const handle: WidgetHandle<'1h' | '24h' | '7d', 'enum'> = ok.widget.latency.range
ok.widget.latency.range.link('7d')
// @ts-expect-error 'bogus' is not a member of the range enum
ok.widget.latency.range.link('bogus')
// @ts-expect-error a widget that was not declared has no handle
void ok.widget.nope
// @ts-expect-error a field that was not declared has no handle
void ok.widget.errors.n

// The validated search carries the optional override keys, typed.
type Input = (typeof ok.validateSearch)['~standard']['types']['input']
const input: Input = { 'w.latency.range': '7d' }
// @ts-expect-error an override key takes the bound field's members
const badInput: Input = { 'w.latency.range': 'bogus' }
// @ts-expect-error an undeclared widget key is rejected
const unknownInput: Input = { 'w.nope.range': '7d' }
void [handle, input, badInput, unknownInput]

// A global handle is not a widget handle.
const takesWidget = (handle: WidgetHandle<'1h' | '24h' | '7d', 'enum'>): string => handle.key
takesWidget(ok.widget.latency.range)
// @ts-expect-error a global handle cannot stand in for a widget handle
takesWidget(globals.field.range)

// A multi or range field binds as a widget field, and its handle is typed by its members.
const bound = defineControls({
  id: 'ctl3-types-bound',
  scope: 'page',
  fields: {},
  widgets: { w: { regions: globals.field.regions, window: globals.field.window } },
})
const regionsHandle: WidgetHandle<readonly ('eu' | 'us')[], 'multi'> = bound.widget.w.regions
bound.widget.w.regions.link(['eu'])
// @ts-expect-error 'ap' is not a member of the bound multi
bound.widget.w.regions.link(['ap'])
bound.widget.w.window.link({ preset: 'custom', from: '2026-01-01', to: '2026-01-31' })
// @ts-expect-error 'bogus' is not a preset of the bound range
bound.widget.w.window.link({ preset: 'bogus' })
type BoundInput = (typeof bound.validateSearch)['~standard']['types']['input']
const boundInput: BoundInput = {
  'w.w.regions': ['eu'],
  'w.w.window': 'custom',
  'w.w.window.from': '2026-01-01',
  'w.w.window.to': '2026-01-31',
}
// @ts-expect-error a range override key takes the presets
const boundBad: BoundInput = { 'w.w.window': 'bogus' }
void [regionsHandle, boundInput, boundBad]

// A widget has as many fields as its card draws: four sit in a toolbar, the head still takes two.
const four = defineControls({
  id: 'ctl3-types-four',
  scope: 'page',
  fields: { page: field.number({ fallback: 1 }) },
  widgets: {
    toolbar: {
      q: field.string(''),
      team: field.enum(['a', 'b'], 'a'),
      window: globals.field.window,
      mine: field.boolean(false),
    },
  },
})
const fourSpecs = [
  spec(four.widget.toolbar.q, 'Search'),
  spec(four.widget.toolbar.team, 'Team'),
  spec(four.widget.toolbar.window, 'Window'),
  spec(four.widget.toolbar.mine, 'Mine'),
] as const
export const fourInToolbar: DataPanelProps['toolbar'] = filterSlot(fourSpecs)
export const twoInHead: DataPanelProps['controls'] = filterSlot([fourSpecs[0], fourSpecs[1]])
// @ts-expect-error '3' is not assignable to '1 | 2': a card head holds one or two controls
export const threeInHead: DataPanelProps['controls'] = filterSlot([
  fourSpecs[0],
  fourSpecs[1],
  fourSpecs[2],
])

// `useReset({ only })` takes widget handles, alone, beside fields, or as the slot that holds them.
export function useFourResets(): void {
  four.useReset({ only: [four.widget.toolbar.q, four.widget.toolbar.window] })
  four.useReset({ only: [four.widget.toolbar.mine, four.field.page] })
  four.useReset({ only: filterSlot(fourSpecs) })
  // @ts-expect-error another store's widget handle is not this store's
  four.useReset({ only: [ok.widget.latency.n] })
}

// `useOverrides` reports keys and widgets.
const overrides = ok.useOverrides()
const keys: readonly string[] = overrides.keys
const widgets: readonly string[] = overrides.widgets
overrides.clearAll()
void [keys, widgets]

// A widget field can own its choice: a scalar spec with its own fallback and no inherited handle.
const owned = defineControls({
  id: 'ctl3-types-owned',
  scope: 'page',
  fields: {},
  widgets: {
    trend: {
      count: field.enum(['working', 'waiting', 'queued'], 'working'),
      top: field.number({ fallback: 5 }),
    },
  },
})
const ownedHandle: WidgetHandle<'working' | 'waiting' | 'queued', 'enum'> = owned.widget.trend.count
owned.widget.trend.count.link('queued')
// @ts-expect-error 'bogus' is not a member of the owned enum
owned.widget.trend.count.link('bogus')
type OwnedInput = (typeof owned.validateSearch)['~standard']['types']['input']
const ownedInput: OwnedInput = { 'w.trend.count': 'queued', 'w.trend.top': 3 }
// @ts-expect-error an owned override key takes the field's members
const ownedBad: OwnedInput = { 'w.trend.count': 'bogus' }
void [ownedHandle, ownedInput, ownedBad]

// An owned field may be a multi or a range; a composite and a device spec do not fit.
const ownedKinds = defineControls({
  id: 'ctl3-types-owned-kinds',
  scope: 'page',
  fields: {},
  widgets: {
    w: {
      regions: field.multi(['eu', 'us'], []),
      window: field.range({ presets: ['7d', '30d'], fallback: '7d', custom: true }),
    },
  },
})
const ownedRegions: WidgetHandle<readonly ('eu' | 'us')[], 'multi'> = ownedKinds.widget.w.regions
ownedKinds.widget.w.window.link({ preset: '30d' })
// @ts-expect-error 'ap' is not a member of the owned multi
ownedKinds.widget.w.regions.link(['ap'])
void ownedRegions
defineControls({
  id: 'ctl3-types-owned-device',
  scope: 'page',
  fields: {},
  // @ts-expect-error a device field is not a URL field
  widgets: { w: { c: field.enum(['a', 'b'], 'a', { url: false }) } },
})
// A multi's or a range's widget handle is a card-slot spec, in the head or the toolbar, with options by member.
const inStat = (controls: StatCardProps['controls']) => controls
const inChart = (controls: ChartCardProps['controls']) => controls
export const rangeInCard = inChart(filterSlot([spec(ownedKinds.widget.w.window, 'Range')]))
export const multiInCard = inStat(filterSlot([spec(ownedKinds.widget.w.regions, 'Regions')]))
export const boundRangeInCard = inChart(filterSlot([spec(bound.widget.w.window, 'Window')]))
const inToolbar = (toolbar: ControlsSlot<'widget'>) => toolbar
export const rangeInToolbar = inToolbar(filterSlot([spec(ownedKinds.widget.w.window, 'Range')]))
export const withMembers = inChart(
  filterSlot([
    spec(ownedKinds.widget.w.window, 'Range', { options: [{ value: '7d', label: '7 days' }] }),
    spec(ownedKinds.widget.w.regions, 'Regions', { options: [{ value: 'eu', label: 'EU' }] }),
  ]),
)
// @ts-expect-error 'nope' is not a preset of the widget range
spec(ownedKinds.widget.w.window, 'Range', { options: [{ value: 'nope', label: 'Nope' }] })
// @ts-expect-error 'nope' is not a member of the widget multi
spec(ownedKinds.widget.w.regions, 'Regions', { options: [{ value: 'nope', label: 'Nope' }] })
// @ts-expect-error a global range is not a card-slot spec
inChart(filterSlot([spec(globals.field.window, 'Window')]))
