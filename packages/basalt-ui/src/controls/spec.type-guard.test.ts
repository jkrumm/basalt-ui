/**
 * Compile-time proof (checked by `tsc --noEmit`) that a card slot takes widget specs only: a spec
 * built from a global or page field fails to type-check where a widget spec is wanted. The valid
 * lines above each `@ts-expect-error` prove it fails for that reason and not everywhere.
 */
import { expect, test } from 'bun:test'
import type { StatCardProps } from '../cards/contract'
import type { ChartCardProps } from '../charts/contract'
import { defineControls, field } from '../router'
import { resetControlsOwnersForTests } from '../router/controls/define'
import type { FilterSpec } from './contract'
import { defineControlKind } from './control-kind'
import { filters } from './filter-slot'
import { filter } from './spec'

// one process runs many files: free the params an earlier file's global claimed
resetControlsOwnersForTests()

const globals = defineControls({
  id: 'globals',
  scope: 'global',
  fields: { range: field.enum(['24h', '7d'], '24h'), q: field.string('') },
})

const overview = defineControls({
  id: 'overview',
  scope: 'page',
  fields: { tab: field.enum(['all', 'errors'], 'all') },
  widgets: { latency: { range: globals.field.range } },
})

// oxlint-disable-next-line typescript/no-explicit-any -- the concept's `FilterSpec<any>[]`: handles of different `T` share a list
type CardSlot = readonly FilterSpec<any, 'widget'>[]
// oxlint-disable-next-line typescript/no-explicit-any -- as above
type PageSlot = readonly FilterSpec<any, 'global' | 'page'>[]

const widgetSpec = filter(overview.widget.latency.range, 'Range')
const globalSpec = filter(globals.field.range, 'Range')
const pageSpec = filter(overview.field.tab, 'Tab', { as: 'segmented' })

export const card: CardSlot = [widgetSpec]
export const page: PageSlot = [globalSpec, pageSpec]

// @ts-expect-error a global spec does not fit a card slot
export const globalInCard: CardSlot = [globalSpec]
// @ts-expect-error a page spec does not fit a card slot
export const pageInCard: CardSlot = [pageSpec]
// @ts-expect-error a widget spec is not a page-level spec
export const widgetInPage: PageSlot = [widgetSpec]

// The scope survives `filters`: the product of widget specs fits a card, the others do not.
const inStat = (controls: StatCardProps['controls']) => controls
const inChart = (controls: ChartCardProps['controls']) => controls

export const widgetInStat = inStat(filters([widgetSpec]))
export const widgetInChart = inChart(filters([widgetSpec]))
export const customInStat = inStat(filters.custom(globals.field.range, 'Range', () => null))
// @ts-expect-error a global spec in a filters does not fit a StatCard
export const globalInStat = inStat(filters([globalSpec]))
// @ts-expect-error a page spec in a filters does not fit a StatCard
export const pageInStat = inStat(filters([pageSpec]))
// @ts-expect-error a mixed filters does not fit a StatCard
export const mixedInStat = inStat(filters([widgetSpec, globalSpec]))
// @ts-expect-error a global spec in a filters does not fit a ChartCard
export const globalInChart = inChart(filters([globalSpec]))

test('a card slot takes widget specs only', () => {
  expect(widgetSpec.scope).toBe('widget')
  expect(globalSpec.scope).not.toBe('widget')
})

// Every field kind `defineControls` makes: `filter` takes its handle with no cast.
const kinds = defineControls({
  id: 'kinds',
  scope: 'page',
  fields: {
    mode: field.enum(['flat', 'grouped'], 'flat'),
    tags: field.multi(['a', 'b'], []),
    text: field.string(''),
    limit: field.number({ fallback: 10, min: 0, int: true }),
    live: field.boolean(false),
    window: field.range({ presets: ['7d', '30d'], fallback: '7d', custom: true }),
  },
})

export const everyKind = [
  filter(kinds.field.mode, 'Tab'),
  filter(kinds.field.tags, 'Tags'),
  filter(kinds.field.text, 'Search'),
  filter(kinds.field.limit, 'Limit'),
  filter(kinds.field.live, 'Live'),
  filter(kinds.field.window, 'Window'),
]

export const withOptions = [
  filter(kinds.field.tags, 'Tags', { options: [{ value: 'a', label: 'A' }], clearable: true }),
  filter(kinds.field.window, 'Window', { options: [{ value: '7d', label: '7 days' }] }),
]

// @ts-expect-error a multi's options are its members, and 'nope' is not one
filter(kinds.field.tags, 'Tags', { options: [{ value: 'nope', label: 'Nope' }] })
// @ts-expect-error a range's options are its presets, and 'nope' is not one
filter(kinds.field.window, 'Window', { options: [{ value: 'nope', label: 'Nope' }] })
// @ts-expect-error an array is not a member of a multi
filter(kinds.field.tags, 'Tags', { options: [{ value: ['a'], label: 'A' }] })

// `as` is closed: a built-in form of the value or a declared kind of it, never a free name.
const tone = defineControlKind<string>({ id: 'tone', render: () => null })
const count = defineControlKind<number>({ id: 'count', render: () => null })
export const declared = filter(kinds.field.text, 'Tone', { as: tone })
export const stepper = filter(kinds.field.text, 'Day', { as: 'date-stepper', unit: 'week' })
export const multiForm = filter(kinds.field.tags, 'Tags', { as: 'segmented' })
// @ts-expect-error an undeclared name is not a form
filter(kinds.field.text, 'Tone', { as: 'tone' })
// @ts-expect-error a kind declared for a number does not draw a string
filter(kinds.field.text, 'Tone', { as: count })
// @ts-expect-error a slider is a number's form, not a string's
filter(kinds.field.text, 'Search', { as: 'slider' })
// @ts-expect-error a multi's forms are combobox and segmented
filter(kinds.field.tags, 'Tags', { as: 'search' })

test('every field kind makes a spec', () => {
  expect(everyKind.map((s) => s.handle.kind)).toEqual([
    'enum',
    'multi',
    'string',
    'number',
    'boolean',
    'range',
  ])
  expect(everyKind.every((s) => s.scope === 'page')).toBe(true)
})

test('a disabled option with a reason compiles', () => {
  const s = filter(globals.field.range, 'Range', {
    as: 'segmented',
    options: [
      { value: '24h', label: 'Last 24 h' },
      { value: '7d', label: 'Last 7 days', disabled: true, reason: 'No run in the last 7 days' },
    ],
  })
  expect(s.options?.[1]?.disabled).toBe(true)
})

test('a disabled option with no reason does not', () => {
  filter(globals.field.range, 'Range', {
    options: [
      // @ts-expect-error a disabled option names its reason
      { value: '7d', label: 'Last 7 days', disabled: true },
    ],
  })
  filter(globals.field.range, 'Range', {
    options: [
      // @ts-expect-error disabled: false is not a form: leave the key out
      { value: '7d', label: 'Last 7 days', disabled: false },
    ],
  })
  expect(true).toBe(true)
})
