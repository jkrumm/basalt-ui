/**
 * Compile-time guards of `col<T>()`: a raw column or a free `cell` is not a `KindColumn`, a key is
 * checked against the kind's value type, and `cell` must declare its value, text and render. One
 * `@ts-expect-error` per bad line; tsc is the test, the runtime body only keeps bun from skipping.
 */
import { describe, expect, test } from 'bun:test'
import type { KindColumn, UseDataTable } from '../contract'
import { col } from './kinds'

type Row = { id: string; name: string; amount: number; at: string; active: boolean }
const c = col<Row>()

export const ok: readonly KindColumn<Row>[] = [
  c.entity('name'),
  c.money('amount', { currency: 'EUR' }),
  c.relativeTime('at'),
  c.boolean('active'),
  c.cell('score', { value: (r) => r.amount, text: String, render: () => null }),
  c.progress('amount'),
  c.cell('label', {
    value: (r) => r.name,
    text: (v) => v,
    render: () => null,
    filter: 'text',
    card: 'meta',
    priority: 3,
  }),
]

export const raw: readonly KindColumn<Row>[] = [
  // @ts-expect-error a raw TanStack column is not a KindColumn
  { accessorKey: 'name', header: 'Name' },
]

export const rawInOptions: Pick<UseDataTable<Row>, 'columns'> = {
  // @ts-expect-error a raw column cannot reach useDataTable's columns
  columns: [{ id: 'name', cell: () => 'x' }],
}

// @ts-expect-error a free `cell` is not an option of any kind
export const freeCell = () => c.text('name', { cell: () => 'x' })

// @ts-expect-error money takes a number key; `name` is a string
export const wrongKey = () => c.money('name', { currency: 'EUR' })

// @ts-expect-error a key off Row is refused
export const unknownKey = () => c.text('nope')

// @ts-expect-error money needs its currency (the unit lands in the header)
export const noCurrency = () => c.money('amount', {})

// @ts-expect-error alignment is derived from the kind, never an option
export const align = () => c.money('amount', { currency: 'EUR', align: 'start' })

// @ts-expect-error cell must declare its text: search, export and the phone card read it
export const noText = () => c.cell('x', { value: (r) => r.amount, render: () => null })

// @ts-expect-error cell must declare the value the engine reads
export const noValue = () => c.cell('x', { text: String, render: () => null })

// @ts-expect-error progress takes a number key; `name` is a string
export const progressOnString = () => c.progress('name')

// @ts-expect-error a codec names kinds only, never options or closures
export const codecClosure = () => c.codec({ amount: { kind: 'money' } })

// @ts-expect-error actions has no value in state, so a codec cannot name it
export const codecActions = () => c.codec({ actions: 'actions' })

// state-1.16: `tone` takes the closed union `options` declares, so a Record over it indexes with no cast.
type Stage = 'open' | 'done'
const STAGES = ['open', 'done'] as const
const STAGE_TONE: Record<Stage, 'good' | 'neutral'> = { open: 'neutral', done: 'good' }
export const toneNoCast: KindColumn<Row> = c.status('name', {
  options: STAGES,
  tone: (value) => STAGE_TONE[value],
})
export const toneFromMutableUnion: KindColumn<Row> = c.status('name', {
  options: ['open', 'done'] as Stage[],
  tone: (value) => STAGE_TONE[value],
})

export const toneIsTheUnion = () =>
  c.status('name', {
    options: STAGES,
    // @ts-expect-error `value` is the union, not a number
    tone: (value) => ({ open: 'neutral', done: 'good' })[value as unknown as number] ?? 'neutral',
  })

// Definitions are a closed record over the options: one per value, none for a value that is no option.
export const definitionsMissing = () =>
  c.status('name', {
    options: ['a', 'b'],
    // @ts-expect-error a definition is missing for "b"
    definitions: { a: 'x' },
  })
export const definitionsExtra = () =>
  c.status('name', {
    options: ['a'],
    // @ts-expect-error a definition for a value that is not an option
    definitions: { a: 'x', z: 'y' },
  })

// state-1.17: `data` may be left out while `phase` is a pending query.
export const noDataWhilePending: UseDataTable<Row> = {
  id: 'rows',
  label: 'Rows',
  columns: [c.entity('name')],
  getRowId: (row) => row.id,
  mode: { kind: 'client' },
  phase: 'loading',
}

describe('col<T>() (type-guard)', () => {
  test('is a compile-time fixture: see the @ts-expect-error directives above', () => {
    expect(ok).toHaveLength(7)
  })
})
