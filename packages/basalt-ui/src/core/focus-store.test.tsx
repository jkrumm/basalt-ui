/** A pinning click is the row's own; what only sits in its DOM keeps its click. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { useFocusScope, useScopeHandle } from './focus-handle'
import { InfoGlyph } from './info-hint'

afterEach(cleanup)

const ROWS = ['Cycle']

function Row(): ReactElement {
  const scope = useFocusScope(ROWS, { announce: (row) => row, pinBy: (row) => row })
  const { pinned } = useScopeHandle(scope)
  return (
    <>
      <div {...scope.item(0)}>
        <span>Row text</span>
        <InfoGlyph title="Cycle">Median filed to closed.</InfoGlyph>
      </div>
      <output>{String(pinned ?? 'none')}</output>
    </>
  )
}

describe('a pinning click', () => {
  test("a click on a definition's text leaves the row unpinned, though the panel sits in it", () => {
    render(<Row />)
    const pinned = (): string => screen.getByRole('status').textContent ?? ''
    fireEvent.click(screen.getByText('Median filed to closed.'))
    expect(pinned()).toBe('none')
    fireEvent.click(screen.getByText('Row text'))
    expect(pinned()).toBe('0')
  })
})
