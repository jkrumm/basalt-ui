import { act, cleanup, fireEvent, render } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { GridPhoto } from './layout'
import { PhotoGrid } from './photo-grid'

afterEach(cleanup)

const photos: GridPhoto[] = Array.from({ length: 12 }, (_, i) => ({ id: String(i), ratio: 1 }))

function Grid({ gap, actions }: { gap?: number; actions?: boolean }) {
  const [current, setCurrent] = useState<string | null>('0')
  return (
    <PhotoGrid
      aria-label="Photos"
      photos={photos}
      layout="columns"
      rowHeight={200}
      gap={gap}
      windowed={false}
      src={(id) => `/t/${id}`}
      label={(i) => `Photo ${i + 1}`}
      current={current}
      onCurrentChange={setCurrent}
      onOpen={() => {}}
      {...(actions && {
        actions: (id: string) => (
          <button type="button" aria-label={`Reject ${id}`}>
            x
          </button>
        ),
      })}
    />
  )
}

const list = (): HTMLElement => document.querySelector('[role="listbox"]')!
const cells = (): HTMLElement[] => [...list().querySelectorAll<HTMLElement>('[role="option"]')]
const group = (): HTMLElement | null => document.querySelector('[data-slot="photo-grid-actions"]')

describe('PhotoGrid', () => {
  test('gap sets the space between two pictures', () => {
    render(<Grid gap={4} />)
    const [first, second] = cells()
    const end = parseFloat(first!.style.left) + parseFloat(first!.style.width)
    // Cells touch, and each picture sits half the gap inside its cell.
    expect(parseFloat(second!.style.left)).toBeCloseTo(end)
    expect(first!.querySelector<HTMLElement>('[data-picture]')!.style.inset).toBe('2px')
  })

  test('actions of the current photo, then the hovered one, sit outside the list', () => {
    render(<Grid actions />)
    expect(group()!.getAttribute('aria-label')).toBe('Photo 1')
    expect(list().contains(group())).toBe(false)
    expect(list().querySelector('button')).toBeNull()
    act(() => {
      fireEvent.pointerOver(cells()[2]!)
    })
    expect(group()!.getAttribute('aria-label')).toBe('Photo 3')
    // A key that moves the current photo takes the actions along, under a resting pointer too.
    act(() => {
      cells()[0]!.focus()
      fireEvent.keyDown(cells()[0]!, { key: 'ArrowRight' })
    })
    expect(group()!.getAttribute('aria-label')).toBe('Photo 2')
  })

  test('the list leaves letter keys to the commands of the shell', () => {
    render(<Grid actions />)
    expect(cells()[0]!.closest('[role="listbox"][data-typeahead="off"]')).toBe(list())
  })

  test('axe is clean on a grid with tile actions', async () => {
    render(<Grid actions />)
    const { violations } = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    })
    expect(violations.map(({ id }) => id)).toEqual([])
  })
})
