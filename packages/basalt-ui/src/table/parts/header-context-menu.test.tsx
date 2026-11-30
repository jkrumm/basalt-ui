/** A right click on a column header opens the menu its button opens. */
import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { settled } from '../../testing/settled'
import { api } from '../invariants/api'
import { renderTable } from '../invariants/harness'
import type { Row } from '../invariants/harness'

afterEach(cleanup)

const c = api.col<Row>()

describe('DataTable header context menu', () => {
  test('the resize handle keeps its own press: no column menu opens over it', () => {
    const { container } = renderTable({ columns: [c.text('name'), c.text('state')] })
    const handle = container.querySelector('thead [data-slot="table-resize"]') as HTMLElement
    expect(fireEvent.contextMenu(handle, { clientX: 10, clientY: 10 })).toBe(true)
    expect(document.querySelector('[role^="menuitem"]')).toBeNull()
    expect(fireEvent.keyDown(handle, { key: 'ContextMenu' })).toBe(false)
  })

  test('a right click on the header cell opens the column menu', async () => {
    const { container } = renderTable({ columns: [c.text('name')] })
    const cell = container.querySelector('thead th[data-kind="text"]') as HTMLElement
    expect(fireEvent.contextMenu(cell, { clientX: 10, clientY: 10 })).toBe(false)
    await settled()
    const items = [...document.querySelectorAll('[role^="menuitem"]')].map((el) => el.textContent)
    expect(items).toContain('Reset column')
  })
})
