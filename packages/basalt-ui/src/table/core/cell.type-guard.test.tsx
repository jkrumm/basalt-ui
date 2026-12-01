/**
 * Compile-time guards of `c.cell`: the value types `text`, `render`, `sort`, `filter` and
 * `aggregate`, a range filter compiles only over a number or a `Date`, and the seam takes no class,
 * style or color. One `@ts-expect-error` per bad line; tsc is the test.
 */
import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import type { DateRangeLike, KindColumn } from '../contract'
import { CellMeta, CellStack } from './cell-parts'
import { col } from './kinds'

type Account = { name: string; country: string; stage: string }
type Row = { id: string; account: Account; spend: number; budget: number; seen: Date; note: string }
const c = col<Row>()
const Picker: DateRangeLike = () => null

export const ok: readonly KindColumn<Row>[] = [
  c.cell('spend', {
    value: (r) => r.spend,
    text: (v) => v.toFixed(2),
    render: (v, r) => (
      <CellStack text={v.toFixed(2)} sub={`${Math.round((v / r.budget) * 100)}% of budget`} />
    ),
    filter: 'range',
    bounds: [0, 1000],
    aggregate: { fn: 'sum', draw: (n, env) => env.format.number(n) },
    sort: (a, b) => a - b,
  }),
  c.cell('account', {
    value: (r) => r.account,
    text: (v) => v.name,
    render: (v) => <CellMeta items={[v.name, v.country, v.stage]} />,
    filter: 'multi',
    group: true,
    sort: (a, b) => a.name.localeCompare(b.name),
  }),
  c.cell('seen', {
    value: (r) => r.seen,
    text: (v) => v.toISOString(),
    render: (v) => v.toISOString(),
    filter: 'range',
    picker: Picker,
  }),
  c.cell('note', { value: (r) => r.note, text: (v) => v, render: (v) => v, filter: 'text' }),
]

// The value reaches `text` and `render` typed from `value`; the row is the table's.
export const typedFromTheRow = (): ReactNode =>
  c.cell('account', {
    value: (r) => r.account,
    // @ts-expect-error `v` is an Account: it has no `amount`
    text: (v) => v.amount,
    render: (v, r) => `${v.name} ${r.id}`,
  }) && null

export const comparatorTyped = () =>
  c.cell('account', {
    value: (r) => r.account,
    text: (v) => v.name,
    render: (v) => v.name,
    // @ts-expect-error the comparator takes two Accounts, so a number operation does not compile
    sort: (a, b) => a - b,
  })

export const rangeOnString = () =>
  c.cell('note', {
    // @ts-expect-error a range filter compiles only for a number or a Date value; `note` is a string
    value: (r) => r.note,
    text: (v) => `${v}`,
    render: (v) => `${v}`,
    filter: 'range',
  })

export const dateRangeNeedsPicker = () =>
  c.cell('seen', {
    // @ts-expect-error a Date range draws its day picker: without `picker` the range is over numbers
    value: (r) => r.seen,
    text: (v) => `${v}`,
    render: () => null,
    filter: 'range',
  })

export const rangeOnStringWithString = () =>
  c.cell('note', {
    // @ts-expect-error `text: String` takes any value, but `value` alone sets the type: a string has no range
    value: (r) => r.note,
    text: String,
    render: String,
    filter: 'range',
  })

export const aggregateOnString = () =>
  c.cell('note', {
    // @ts-expect-error a reduce needs a number value: `aggregate` makes `value` return one
    value: (r) => r.note,
    text: (v) => String(v),
    render: (v) => String(v),
    aggregate: { fn: 'sum' },
  })

export const noClassName = () =>
  c.cell('note', {
    value: (r) => r.note,
    text: (v) => v,
    render: (v) => v,
    // @ts-expect-error the seam takes no class: the table owns the cell
    className: 'bg-red-500',
  })

export const noStyle = () =>
  c.cell('note', {
    value: (r) => r.note,
    text: (v) => v,
    render: (v) => v,
    // @ts-expect-error the seam takes no style
    style: { color: 'red' },
  })

// A cell inside a run infers its value from `value`, with no type argument.
export const runCells = () =>
  c.run('day', [1, 2], {
    key: String,
    header: String,
    column: (id, n) =>
      c.cell(id, {
        value: (r) => [r.spend * n],
        absent: () => false,
        text: (v) => v.map((x) => x.toFixed(2)).join(),
        render: (v) => v.length,
      }),
  })

// @ts-expect-error a cell part takes no class
export const stackClass = () => <CellStack text="a" className="text-bad" />

// @ts-expect-error a cell part takes no color
export const metaColor = () => <CellMeta items={['a']} color="red" />

// @ts-expect-error a codec takes the column list, never a map of ids to kinds
export const codecMap = () => c.codec({ spend: 'cell:range' })

export const codecCell = () => c.codec(ok)

describe('c.cell (type-guard)', () => {
  test('is a compile-time fixture: see the @ts-expect-error directives above', () => {
    expect(ok).toHaveLength(4)
  })
})
