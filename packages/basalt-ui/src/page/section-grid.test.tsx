import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { SectionGrid, SectionGridItem } from './section-grid'

afterEach(cleanup)

const cells = (root: ParentNode) => [
  ...root.querySelectorAll<HTMLElement>('[data-slot="section-grid-item"]'),
]
const spans = (cell: HTMLElement) =>
  cell.className.split(' ').filter((name) => name.includes('col-span-'))

const data = [
  { id: 'c', span: 4, order: 3 },
  { id: 'a', span: 8, order: 1 },
  { id: 'b', span: 4, order: 2 },
]
const grid = () => (
  <SectionGrid>
    {data.map(({ id, span, order }) => (
      <SectionGridItem key={id} span={span} order={order}>
        {id}
      </SectionGridItem>
    ))}
  </SectionGrid>
)

describe('SectionGrid', () => {
  test('renders the cells sorted by order, equal numbers as written', () => {
    const { container } = render(grid())
    expect(cells(container).map((cell) => cell.textContent)).toEqual(['a', 'b', 'c'])
    cleanup()
    const equal = render(
      <SectionGrid>
        <SectionGridItem>x</SectionGridItem>
        <SectionGridItem order={-1}>y</SectionGridItem>
        <SectionGridItem>z</SectionGridItem>
      </SectionGrid>,
    )
    expect(cells(equal.container).map((cell) => cell.textContent)).toEqual(['y', 'x', 'z'])
  })

  test('is one column, then halves in pairs, then the written span', () => {
    const { container } = render(grid())
    expect(cells(container).map(spans)).toEqual([
      ['col-span-12', '@min-[52.5rem]/section-grid:col-span-8'],
      [
        'col-span-12',
        '@min-[37.5rem]/section-grid:col-span-6',
        '@min-[52.5rem]/section-grid:col-span-4',
      ],
      [
        'col-span-12',
        '@min-[37.5rem]/section-grid:col-span-6',
        '@min-[52.5rem]/section-grid:col-span-4',
      ],
    ])
  })

  test('a half with no partner takes the whole middle row', () => {
    const { container } = render(
      <SectionGrid>
        <SectionGridItem span={4}>a</SectionGridItem>
        <SectionGridItem span={4}>b</SectionGridItem>
        <SectionGridItem span={4}>c</SectionGridItem>
      </SectionGrid>,
    )
    expect(cells(container).map((cell) => cell.className.includes('37.5rem'))).toEqual([
      true,
      true,
      false,
    ])
  })

  test('holds a span to 1 through 12 and gives any other child a whole row', () => {
    const { container } = render(
      <SectionGrid>
        <SectionGridItem span={0}>a</SectionGridItem>
        <SectionGridItem span={40}>b</SectionGridItem>
        <SectionGridItem span={Number.NaN}>c</SectionGridItem>
        <i>d</i>
        {false}
      </SectionGrid>,
    )
    expect(cells(container).map((cell) => spans(cell).at(-1)?.split(':')[1])).toEqual([
      'col-span-1',
      'col-span-12',
      'col-span-12',
      'col-span-12',
    ])
  })

  test('hydrates the server string without a mismatch', async () => {
    const host = document.body.appendChild(document.createElement('div'))
    host.innerHTML = renderToString(grid())
    const before = host.innerHTML
    const errors: unknown[] = []
    const root = await act(async () =>
      hydrateRoot(host, grid(), { onRecoverableError: (error) => errors.push(error) }),
    )
    expect(errors).toEqual([])
    expect(host.innerHTML).toBe(before)
    act(() => root.unmount())
    host.remove()
  })
})
