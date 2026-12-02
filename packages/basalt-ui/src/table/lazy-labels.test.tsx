/**
 * A lazy header word is read at render, in the provider's locale, never while the column is defined:
 * a catalogue is often not active when the module is imported ("Attempted to call a translation
 * function without setting a locale"), so a column defined at import time must not call its label.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { BasaltProvider } from '../core/provider'
import { col, specOf } from './core/kinds'
import { shownText, specAt } from './core/kinds-spec'
import { createFormat } from '../core/format'
import { DataTable } from './parts/data-table'
import { useDataTable } from './use-data-table'

afterEach(cleanup)

type Row = { id: string; name: string; amount: number; on: boolean }
const ROWS: Row[] = [{ id: 'a', name: 'Alpha', amount: 3, on: true }]

// The catalogue is inactive while the columns below are defined, as at the import of a route module.
let active = false
const word =
  (en: string, de: string) =>
  (locale: string): string => {
    if (!active)
      throw new Error('Attempted to call a translation function without setting a locale')
    return locale.startsWith('de') ? de : en
  }

const c = col<Row>()
const columns = [
  c.entity('name', { header: word('Name', 'Bezeichnung'), info: word('Who it is', 'Wer es ist') }),
  c.number('amount', {
    header: { label: word('Amount', 'Menge'), sub: word('per day', 'pro Tag') },
  }),
  c.boolean('on', {
    header: word('Active', 'Aktiv'),
    labels: [word('Yes', 'Ja'), word('No', 'Nein')],
  }),
]
active = true

function Subject(): ReactElement {
  const t = useDataTable({
    id: 'lazy-labels',
    label: 'Rows',
    columns,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return <DataTable table={t} />
}

const head = (id: string): string | undefined =>
  document.querySelector(`thead th[data-col="${id}"]`)?.textContent ?? undefined

describe('lazy header words', () => {
  test('defining the columns with no catalogue active never calls a label', () => {
    active = false
    expect(() => {
      const d = col<Row>()
      d.entity('name', { header: word('Name', 'Bezeichnung'), info: word('x', 'y') })
      d.number('amount', { header: { label: word('A', 'B'), sub: word('c', 'd') } })
      d.boolean('on', {
        header: word('Active', 'Aktiv'),
        labels: [word('Yes', 'Ja'), word('No', 'Nein')],
      })
    }).not.toThrow()
    active = true
  })

  test('a run of generated columns reads its lazy label and sub only at render', () => {
    active = false
    let built: unknown
    expect(() => {
      built = col<Row>().run('day', ['1', '2'], {
        key: (d) => d,
        header: (d) => ({ label: word(`Day ${d}`, `Tag ${d}`), sub: word('Mon', 'Mo') }),
        column: (id) =>
          col<Row>().cell(id, {
            value: (r) => r.name,
            text: (v) => String(v),
            render: (v) => String(v),
            width: 3,
          }),
      })
    }).not.toThrow()
    active = true
    expect(built).toHaveLength(2)
  })

  test('a boolean with lazy words shows them in the shown text (phone card, export) after relabel', () => {
    const spec = specOf(columns[2]!)
    const format = createFormat({ locale: 'de' })
    const at = specAt(spec, 'de', { yes: 'Ja', no: 'Nein' } as never)
    expect(shownText(at, ROWS[0]!, format, 0)).toBe('Ja')
  })

  test('the header, its sub line and the boolean words are read at render in the provider locale', () => {
    render(
      <BasaltProvider locale="de">
        <Subject />
      </BasaltProvider>,
    )
    expect(head('name')).toContain('Bezeichnung')
    expect(head('amount')).toContain('Menge')
    expect(head('amount')).toContain('pro Tag')
    expect(head('on')).toContain('Aktiv')
  })

  test('a switch of locale re-reads them', () => {
    const view = render(
      <BasaltProvider locale="de">
        <Subject />
      </BasaltProvider>,
    )
    view.rerender(
      <BasaltProvider locale="en">
        <Subject />
      </BasaltProvider>,
    )
    expect(head('name')).toContain('Name')
    expect(head('amount')).toContain('Amount')
  })
})
