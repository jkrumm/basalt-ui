import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  selectParts,
} from './select'

afterEach(cleanup)

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma', disabled: true },
]

function Mark(props: {
  className?: string
  'aria-hidden'?: boolean | 'true' | 'false'
}): ReactElement {
  return <svg data-testid="mark" className={props.className} aria-hidden={props['aria-hidden']} />
}

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

function Form(): ReactElement {
  return <Select aria-label="Stage" options={OPTIONS} defaultValue="b" className="w-40" />
}

describe('select module', () => {
  test('the options form renders with no provider and the trigger shows the selected label', () => {
    const { container, getByRole } = render(<Form />)
    // the hidden input is UI SDK's own slot, beside the trigger
    expect(slots(container)).toEqual([
      'select',
      'select-trigger',
      'select-value',
      'select-form-input',
    ])
    const trigger = getByRole('combobox', { name: 'Stage' })
    expect(trigger.getAttribute('data-slot')).toBe('select-trigger')
    expect(trigger.textContent).toContain('Beta')
  })

  test('an items entry for null is what the trigger says while nothing is selected', () => {
    const { getByRole } = render(
      <Select
        items={[
          { value: null, label: 'Pick a stage' },
          { value: 'a', label: 'Alpha' },
        ]}
      >
        <SelectTrigger aria-label="Stage">
          <SelectValue />
        </SelectTrigger>
      </Select>,
    )
    expect(getByRole('combobox').textContent).toBe('Pick a stage')
    expect(getByRole('combobox').hasAttribute('data-placeholder')).toBe(true)
  })

  test("a closed select shows the label of a '' option", () => {
    const { getByRole } = render(
      <Select
        aria-label="Stage"
        value=""
        options={[
          { value: '', label: 'Any' },
          { value: 'a', label: 'Alpha' },
        ]}
      />,
    )
    expect(getByRole('combobox').textContent).toBe('Any')
  })

  test('a function child of SelectValue gets the value, and grouped items name it', () => {
    const groups = [{ items: [{ value: 'a', label: 'Alpha' }] }]
    const { getAllByRole } = render(
      <>
        <Select defaultValue="a">
          <SelectTrigger aria-label="own">
            <SelectValue>{(value) => `Stage ${String(value)}`}</SelectValue>
          </SelectTrigger>
        </Select>
        <Select items={groups} defaultValue="a">
          <SelectTrigger aria-label="grouped">
            <SelectValue />
          </SelectTrigger>
        </Select>
      </>,
    )
    expect(getAllByRole('combobox').map((el) => el.textContent)).toEqual(['Stage a', 'Alpha'])
  })

  test('a width class lands on the wrapper and the trigger fills it', () => {
    const { container } = render(<Form />)
    const wrapper = container.querySelector('[data-slot="select"]')
    expect(wrapper?.className).toContain('w-40')
    expect(wrapper?.className).not.toContain('w-full')
  })

  test('a sheet select, options or parts form, draws its list in the sheet, not the top layer', async () => {
    const inSheet = (): boolean | undefined =>
      document.querySelector('[data-slot="sheet-content"] [data-slot="select-content"]') !== null
    const options = render(<Select aria-label="Stage" options={OPTIONS} open present="sheet" />)
    await waitFor(() =>
      expect(document.querySelector('[data-slot="select-content"]')).not.toBeNull(),
    )
    expect(inSheet()).toBe(true)
    options.unmount()
    render(
      <Select open present="sheet">
        <SelectTrigger aria-label="Stage">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent aria-label="Stage">
          <SelectItem value="a">Alpha</SelectItem>
        </SelectContent>
      </Select>,
    )
    await waitFor(() =>
      expect(document.querySelector('[data-slot="select-content"]')).not.toBeNull(),
    )
    expect(inSheet()).toBe(true)
  })

  test('the parts form composes the same trigger', () => {
    const { getByRole } = render(
      <Select defaultValue="a">
        <SelectTrigger aria-labelledby="stage-label">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Alpha</SelectItem>
        </SelectContent>
      </Select>,
    )
    expect(getByRole('combobox').getAttribute('aria-labelledby')).toBe('stage-label')
  })

  test('the parts form shows the selected label in the closed trigger when given items', () => {
    const { getByRole } = render(
      <Select defaultValue="a" items={[{ value: 'a', label: 'Alpha' }]}>
        <SelectTrigger aria-label="Stage">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Alpha</SelectItem>
        </SelectContent>
      </Select>,
    )
    expect(getByRole('combobox').textContent).toContain('Alpha')
  })

  test('the placeholder shows while no value is selected', () => {
    const { getByRole } = render(
      <Select aria-label="Stage" options={OPTIONS} placeholder="Pick one" />,
    )
    expect(getByRole('combobox').textContent).toContain('Pick one')
  })

  test('server render keeps the slots', () => {
    const html = renderToString(<Form />)
    for (const part of ['select', 'select-trigger', 'select-value']) {
      expect(html).toContain(`data-slot="${part}"`)
    }
  })

  test('selectParts lists every slot the module can render', () => {
    expect(Object.keys(selectParts)).toEqual([
      'select',
      'select-trigger',
      'select-value',
      'select-content',
      'select-item',
      'select-group',
      'native-select',
    ])
  })
})

describe('Select options with an icon and a description', () => {
  test('the trigger shows the icon and the label, never the description', () => {
    const { getByRole, getByTestId } = render(
      <Select
        aria-label="Stage"
        defaultValue="a"
        options={[{ value: 'a', label: 'Alpha', description: 'The first stage', icon: Mark }]}
      />,
    )
    const trigger = getByRole('combobox', { name: 'Stage' })
    expect(trigger.textContent).toContain('Alpha')
    expect(trigger.textContent).not.toContain('The first stage')
    expect(trigger.contains(getByTestId('mark'))).toBe(true)
    expect(getByTestId('mark').getAttribute('aria-hidden')).toBe('true')
  })

  test('an option without an icon or a description keeps the plain label in the trigger', () => {
    const { getByRole, queryByTestId } = render(
      <Select aria-label="Stage" defaultValue="a" options={OPTIONS} />,
    )
    expect(getByRole('combobox', { name: 'Stage' }).textContent).toContain('Alpha')
    expect(queryByTestId('mark')).toBeNull()
  })
})

describe('Select read-only look', () => {
  test('a read-only trigger carries the read-only look and the data-readonly attribute', () => {
    const { getByRole } = render(
      <Select aria-label="Stage" defaultValue="a" readOnly options={OPTIONS} />,
    )
    const trigger = getByRole('combobox', { name: 'Stage' })
    expect(trigger.getAttribute('data-readonly')).not.toBeNull()
    expect(trigger.className).toContain('data-readonly:bg-transparent')
    expect(trigger.className).toContain('data-readonly:border-border')
    expect(trigger.className).toContain('data-readonly:cursor-default')
  })
})

type Contract = { pattern: string; allow: string[]; deny: string[] }
const contracts = (
  JSON.parse(readFileSync(join(import.meta.dirname, 'no-restyle.generated.json'), 'utf8')) as {
    contracts: Contract[]
  }
).contracts

const glob = (g: string): RegExp => new RegExp(`^${g.replace(/\*/g, '.*')}$`)
/** The bought rule's `display` class group, as the deny list names it. */
const DISPLAY = ['block', 'inline-block', 'inline', 'flex', 'inline-flex', 'grid', 'hidden']
const denied = (component: string, cls: string): boolean => {
  const contract = contracts.find((c) => new RegExp(c.pattern).test(component))
  return (
    contract?.deny.some((g) => (g === 'display' ? DISPLAY.includes(cls) : glob(g).test(cls))) ??
    false
  )
}

describe('select no-restyle contract', () => {
  test('a width class on Select, NativeSelect (ui/native-select) and SelectTrigger passes; height and display are denied', () => {
    for (const component of ['Select', 'SelectTrigger', 'NativeSelect']) {
      for (const ok of ['w-40', 'w-full', 'flex-1', 'min-w-0', 'mt-2']) {
        expect(denied(component, ok)).toBe(false)
      }
      for (const bad of ['h-12', 'min-h-10', 'size-8', 'flex', 'hidden']) {
        expect(denied(component, bad)).toBe(true)
      }
    }
  })
})

describe('Select on the list engine', () => {
  const GROUPED = [
    {
      label: 'Europe',
      options: [
        { value: 'de', label: 'Germany' },
        { value: 'fr', label: 'France' },
      ],
    },
    { label: 'Asia', options: [{ value: 'jp', label: 'Japan', description: 'Tokyo' }] },
  ]
  const rows = (): string[] =>
    [
      ...document.querySelectorAll(
        '[data-name="option-group-label"], [data-name="option-group-label"], [data-name="option-row"], [data-name="option-row"]',
      ),
    ].map((el) =>
      (el.getAttribute('data-name') ?? el.getAttribute('data-slot')) === 'option-group-label'
        ? `# ${el.textContent ?? ''}`
        : (el.querySelector('[data-name="option-label"], [data-slot="option-label"]')
            ?.textContent ?? ''),
    )

  test('groups render as headers over the shared option row', async () => {
    await act(async () => {
      render(<Select aria-label="Country" options={GROUPED} defaultOpen />)
    })
    expect(rows()).toEqual(['# Europe', 'Germany', 'France', '# Asia', 'Japan'])
    expect(document.querySelector('[data-slot="option-description"]')?.textContent).toBe('Tokyo')
  })

  test('searchable adds a search field that ranks across the groups', async () => {
    await act(async () => {
      render(<Select aria-label="Country" options={GROUPED} searchable defaultOpen />)
    })
    const search = document.querySelector('[data-name="select-search"]') as HTMLInputElement
    expect(search).not.toBeNull()
    await act(async () => {
      fireEvent.change(search, { target: { value: 'jap' } })
    })
    expect(rows()).toEqual(['# Asia', 'Japan'])
    await act(async () => {
      fireEvent.click(document.querySelector('[data-name="option-row"]') as Element)
    })
    expect(document.querySelector('[data-name="select-trigger"]')?.textContent).toContain('Japan')
    expect(search.value).toBe('')
  })

  test('a loader makes it searchable and asks it for the text', async () => {
    const queries: string[] = []
    const load = async (query: string) => {
      queries.push(query)
      return [{ value: query, label: `Result for ${query || 'nothing'}` }]
    }
    await act(async () => {
      render(<Select aria-label="Repo" options={load} defaultOpen />)
    })
    await waitFor(() => expect(rows()).toEqual(['Result for nothing']))
    await act(async () => {
      fireEvent.change(document.querySelector('[data-name="select-search"]') as Element, {
        target: { value: 'ui' },
      })
    })
    await waitFor(() => expect(rows()).toEqual(['Result for ui']))
    expect(queries).toEqual(['', 'ui'])
  })
})

test('the parts form hands its size to the trigger', () => {
  const { getByRole } = render(
    <Select size="sm">
      <SelectTrigger aria-label="Stage">
        <SelectValue placeholder="Pick" />
      </SelectTrigger>
    </Select>,
  )
  expect(getByRole('combobox', { name: 'Stage' }).classList).toContain('h-6')
})
