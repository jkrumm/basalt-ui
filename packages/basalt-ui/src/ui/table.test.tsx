import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  StaticTable,
  tableParts,
} from './table'

afterEach(cleanup)

const composed = tableParts.filter((part) => part !== 'static-table')

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

const Sample = ({ size }: { size?: 'md' | 'sm' }) => (
  <Table size={size} aria-label="Orders">
    <TableCaption>Amounts in EUR.</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Order</TableHead>
        <TableHead numeric>Amount</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow>
        <TableCell>#4821</TableCell>
        <TableCell numeric>1,204.00</TableCell>
      </TableRow>
    </TableBody>
  </Table>
)

describe('table module', () => {
  test('renders with no provider; every part carries data-slot and tableParts lists them', () => {
    const { container } = render(<Sample />)
    expect(new Set(slots(container))).toEqual(new Set(composed))
    expect(container.firstElementChild?.tagName).toBe('TABLE')
  })

  test('server render keeps every slot with no provider', () => {
    const html = renderToString(<Sample />)
    for (const part of composed) expect(html).toContain(`data-slot="${part}"`)
  })

  test('md follows the density row height and is the default', () => {
    const { getByLabelText } = render(<Sample />)
    expect(getByLabelText('Orders').className).toContain(
      '[--basalt-table-row-h:var(--basalt-row-h)]',
    )
    expect(getByLabelText('Orders').className).not.toContain('[--basalt-table-row-h:1.75rem]')
  })

  test('sm sets the fixed row height on every pointer', () => {
    const { getByLabelText } = render(<Sample size="sm" />)
    const { className } = getByLabelText('Orders')
    expect(className).toContain('[--basalt-table-row-h:1.75rem]')
    expect(className).not.toContain('pointer-coarse')
  })

  test('the head sticks and rows carry hairlines by default', () => {
    const { container } = render(<Sample />)
    expect(container.querySelector('thead')?.className).toContain('[&_th]:sticky')
    expect(container.querySelector('th')?.className).toContain('border-b')
    expect(container.querySelector('td')?.className).toContain('border-b')
  })

  test('the grid look rules both axes in the row rule color, compact and tabular', () => {
    const { getByLabelText } = render(
      <Table variant="grid" aria-label="Orders">
        <TableBody>
          <TableRow>
            <TableCell>#4821</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    const table = getByLabelText('Orders')
    expect(table.getAttribute('data-variant')).toBe('grid')
    expect(table.className).toContain('[&_:is(th,td)]:border-e')
    expect(table.className).toContain('[&_:is(th,td)]:border-border')
    expect(table.className).toContain('[&_:is(th,td):last-child]:border-e-0')
    expect(table.className).toContain('tabular-nums')
    expect(table.className).toContain('[--basalt-table-row-h:1.75rem]')
    // the row rule the cells already draw is the same token: both axes share one color
    expect(table.querySelector('td')?.className).toContain('border-border')
  })

  test('the reading look is the default and draws no column rules', () => {
    const { getByLabelText } = render(<Sample />)
    expect(getByLabelText('Orders').hasAttribute('data-variant')).toBe(false)
    expect(getByLabelText('Orders').className).not.toContain('border-e')
  })

  test('numeric aligns right with tabular numerals, the plain column does not', () => {
    const { getByText } = render(<Sample />)
    expect(getByText('Amount').className).toContain('tabular-nums')
    expect(getByText('1,204.00').className).toContain('text-right')
    expect(getByText('Order').className).not.toContain('tabular-nums')
    expect(getByText('#4821').className).not.toContain('tabular-nums')
  })

  test('className merges and DOM props pass through', () => {
    const { getByText } = render(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell className="w-1/3" colSpan={2}>
              x
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    const cell = getByText('x')
    expect(cell.className).toContain('w-1/3')
    expect(cell.className).toContain('border-b')
    expect(cell.getAttribute('colspan')).toBe('2')
  })
})

const ariaSorts = (container: HTMLElement) =>
  [...container.querySelectorAll('th, td')].map((el) => el.getAttribute('aria-sort'))

describe('StaticTable', () => {
  const rows = [
    ['Team', '10'],
    ['Business', '50'],
  ]

  test('draws the head, the rows in order and the caption from data, with no provider', () => {
    const { container } = render(
      <StaticTable
        head={['Plan', 'Seats']}
        rows={rows}
        numericColumns={[1]}
        caption="Seats per plan."
        aria-label="Plans"
      />,
    )
    expect(container.querySelector('caption')?.textContent).toBe('Seats per plan.')
    expect([...container.querySelectorAll('thead th')].map((el) => el.textContent)).toEqual([
      'Plan',
      'Seats',
    ])
    expect(
      [...container.querySelectorAll('tbody tr')].map((tr) =>
        [...tr.querySelectorAll('td')].map((td) => td.textContent),
      ),
    ).toEqual(rows)
    expect(container.querySelector('table')?.getAttribute('aria-label')).toBe('Plans')
    expect(new Set(slots(container))).toEqual(new Set(tableParts))
  })

  test('right-aligns the numeric columns in the head and in every row', () => {
    const { container } = render(
      <StaticTable head={['Plan', 'Seats']} rows={rows} numericColumns={[1]} />,
    )
    const numeric = [...container.querySelectorAll('.text-right')]
    expect(numeric).toHaveLength(3)
    expect(container.querySelector('tbody td')?.className).not.toContain('text-right')
  })

  test('says the sorted column on its head alone, and nothing without a sort', () => {
    const head = ['Plan', 'Seats']
    const { container } = render(
      <StaticTable head={head} rows={rows} sort={{ column: 1, direction: 'descending' }} />,
    )
    expect(ariaSorts(container)).toEqual([null, 'descending', null, null, null, null])
    const plain = render(<StaticTable head={head} rows={rows} />)
    expect(ariaSorts(plain.container).every((mark) => mark === null)).toBe(true)
  })

  test('leaves the head and the caption out when none is given', () => {
    const { container } = render(<StaticTable rows={rows} />)
    expect(container.querySelector('thead')).toBeNull()
    expect(container.querySelector('caption')).toBeNull()
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2)
  })

  test('passes size and variant to the table', () => {
    const { container } = render(<StaticTable rows={rows} variant="grid" />)
    expect(container.querySelector('table')?.getAttribute('data-variant')).toBe('grid')
    const small = render(<StaticTable rows={rows} size="sm" />)
    expect(small.container.querySelector('table')?.className).toContain(
      '[--basalt-table-row-h:1.75rem]',
    )
  })
})
