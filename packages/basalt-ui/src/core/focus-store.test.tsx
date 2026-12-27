/** A pinning click is the row's own; what only sits in its DOM keeps its click. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { useFocusScope, useScopeHandle } from './focus-handle'
import { InfoGlyph } from './info-hint'

afterEach(cleanup)

const ROWS = ['Cycle']

const pinnedText = (): string => screen.getByRole('status').textContent ?? ''

const CYCLES = ['Cycle']

function Chart(): ReactElement {
  const scope = useFocusScope(CYCLES, { announce: (row) => row, pinBy: (row) => row })
  const { pinned } = useScopeHandle(scope)
  return (
    <>
      <div {...scope.target} aria-label="Cycles">
        <div {...scope.item(0)} data-testid="mark" />
      </div>
      <output>{String(pinned ?? 'none')}</output>
    </>
  )
}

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

function Panel({
  onClose,
  overlay = false,
}: {
  onClose: () => void
  overlay?: boolean
}): ReactElement {
  return (
    <dialog
      open
      data-slot={overlay ? 'peek' : undefined}
      aria-label="Panel"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) onClose()
      }}
    >
      <Chart />
    </dialog>
  )
}

describe('Escape on a pinned target', () => {
  test('a click pins the mark, and Escape on the container releases it', () => {
    render(<Chart />)
    fireEvent.click(screen.getByTestId('mark'))
    expect(pinnedText()).toBe('0')
    fireEvent.keyDown(screen.getByRole('group'), { key: 'Escape' })
    expect(pinnedText()).toBe('none')
  })

  test('the Escape that releases the pin does not reach an enclosing panel', () => {
    const closed: string[] = []
    render(<Panel onClose={() => closed.push('panel')} />)
    fireEvent.click(screen.getByTestId('mark'))
    fireEvent.keyDown(screen.getByRole('group'), { key: 'Escape' })
    expect(pinnedText()).toBe('none')
    expect(closed).toEqual([])
  })

  test('an open overlay keeps a pinned Escape: the pin stays and no enclosing panel closes', () => {
    const closed: string[] = []
    render(<Panel overlay onClose={() => closed.push('peek')} />)
    fireEvent.click(screen.getByTestId('mark'))
    fireEvent.keyDown(screen.getByRole('group'), { key: 'Escape' })
    expect(pinnedText()).toBe('0')
    expect(closed).toEqual([])
  })
})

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
