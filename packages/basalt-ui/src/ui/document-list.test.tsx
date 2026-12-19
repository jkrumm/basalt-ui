import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { inAppHref } from '../core/href'
import { RecentList, RevisionList } from './document-list'
import type { Revision } from './document-list'

afterEach(cleanup)

const NOW = Date.now()
const DOCS = Array.from({ length: 10 }, (_, i) => ({
  id: `doc-${i}`,
  label: `Document ${i}`,
  at: NOW - i * 60_000,
}))

describe('RecentList', () => {
  test('RecentList shows at most limit rows', () => {
    const { rerender } = render(<RecentList label="Recently opened" items={DOCS} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(8)
    rerender(<RecentList label="Recently opened" items={DOCS} limit={3} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('Document 0')).toBeTruthy()
    expect(screen.queryByText('Document 3')).toBeNull()
  })

  test('a row with href is a link and one without is a button', () => {
    const opened: string[] = []
    render(
      <RecentList
        label="Recently opened"
        items={[
          { id: 'a', label: 'Linked', href: inAppHref('/docs/a'), sub: 'notes' },
          { id: 'b', label: 'Plain', at: NOW },
        ]}
        onOpen={(id) => opened.push(id)}
      />,
    )
    expect(screen.getByRole('navigation', { name: 'Recently opened' })).toBeTruthy()
    const link = screen.getByRole('link', { name: /Linked/ })
    expect(link.getAttribute('href')).toBe('/docs/a')
    expect(screen.getByText('notes')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Plain/ }))
    expect(opened).toEqual(['b'])
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  test('an empty list renders nothing', () => {
    const { container } = render(<RecentList label="Recently opened" items={[]} />)
    expect(container.innerHTML).toBe('')
  })
})

const REVISIONS: Revision[] = [
  { id: 'r3', at: NOW, author: 'Ada', summary: 'Current text', tag: 'Saved', current: true },
  { id: 'r2', at: NOW - 3_600_000, author: 'Alan', summary: 'Added a section', tag: 'Auto-saved' },
  { id: 'r1', at: NOW - 86_400_000, summary: 'First draft' },
]

function Harness({ restored }: { restored: string[] }): ReactElement {
  const [selected, setSelected] = useState<string | null>(null)
  return (
    <RevisionList
      label="Revisions"
      revisions={REVISIONS}
      selectedId={selected}
      onSelect={setSelected}
      onRestore={(id) => restored.push(id)}
    />
  )
}

const rowOf = (text: RegExp): HTMLElement => screen.getByRole('button', { name: text })
const restoreButton = (): HTMLButtonElement =>
  screen.getByRole('button', { name: 'Restore' }) as HTMLButtonElement

describe('RevisionList', () => {
  test('RevisionList marks the selected row current and moves with the arrow keys', () => {
    render(<Harness restored={[]} />)
    const rows = screen.getByRole('list', { name: 'Revisions' }).querySelectorAll('li button')
    expect(rows).toHaveLength(3)
    expect([...rows].some((row) => row.getAttribute('aria-current') === 'true')).toBe(false)
    fireEvent.click(rowOf(/Added a section/))
    expect(rowOf(/Added a section/).getAttribute('aria-current')).toBe('true')
    const second = rowOf(/Added a section/)
    second.focus()
    fireEvent.keyDown(second, { key: 'ArrowDown' })
    expect(rowOf(/First draft/).getAttribute('aria-current')).toBe('true')
    expect(document.activeElement).toBe(rowOf(/First draft/))
    fireEvent.keyDown(rowOf(/First draft/), { key: 'ArrowDown' })
    expect(rowOf(/First draft/).getAttribute('aria-current')).toBe('true')
    fireEvent.keyDown(rowOf(/First draft/), { key: 'Home' })
    expect(rowOf(/Current text/).getAttribute('aria-current')).toBe('true')
    fireEvent.keyDown(rowOf(/Current text/), { key: 'End' })
    expect(rowOf(/First draft/).getAttribute('aria-current')).toBe('true')
    fireEvent.keyDown(rowOf(/First draft/), { key: 'ArrowUp' })
    expect(rowOf(/Added a section/).getAttribute('aria-current')).toBe('true')
    expect(rowOf(/Added a section/).textContent).toContain('Auto-saved')
  })

  test('Restore calls onRestore with the selected id', () => {
    const restored: string[] = []
    render(<Harness restored={restored} />)
    expect(restoreButton().disabled).toBe(true)
    fireEvent.click(rowOf(/Added a section/))
    expect(restoreButton().disabled).toBe(false)
    fireEvent.click(restoreButton())
    expect(restored).toEqual(['r2'])
  })

  test('without onRestore no Restore button is drawn and the rows still select', () => {
    render(
      <RevisionList
        label="Revisions"
        revisions={REVISIONS}
        selectedId={null}
        onSelect={() => undefined}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull()
    expect(
      screen.getByRole('list', { name: 'Revisions' }).querySelectorAll('li button'),
    ).toHaveLength(3)
  })

  test('Restore is disabled on the current revision', () => {
    const restored: string[] = []
    render(<Harness restored={restored} />)
    fireEvent.click(rowOf(/Current text/))
    expect(restoreButton().disabled).toBe(true)
    fireEvent.click(restoreButton())
    expect(restored).toEqual([])
  })
})
