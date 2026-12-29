import axe from 'axe-core'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { IntlScope } from '../core/provider-props'
import { Dialog, DialogContent } from './dialog'
import { frame, settle } from '../../tests/support/settle'
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  Combobox,
  ComboboxChips,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  comboboxChipVariants,
  comboboxInputVariants,
  autocompleteInputVariants,
  comboboxParts,
} from './combobox'
import type { ListSource } from './combobox'

afterEach(cleanup)

const ITEMS = ['Berlin', 'Hamburg', 'Munich']

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

function Cities(props: { defaultOpen?: boolean }): ReactElement {
  return (
    <Combobox items={ITEMS} defaultOpen={props.defaultOpen ?? false}>
      <ComboboxInput aria-label="City" placeholder="Search" />
      <ComboboxContent empty="No results">
        {(item: string) => (
          <ComboboxItem key={item} value={item}>
            {item}
          </ComboboxItem>
        )}
      </ComboboxContent>
    </Combobox>
  )
}

const open = async (ui: ReactElement): Promise<void> => {
  await act(async () => {
    render(ui)
  })
}

describe('combobox module', () => {
  test('a sheet combobox draws its search field and list in the sheet', async () => {
    render(
      <Combobox items={ITEMS} open present="sheet">
        <ComboboxInput aria-label="City" />
        <ComboboxContent empty="No results">
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxContent>
      </Combobox>,
    )
    await waitFor(() =>
      expect(document.querySelector('[data-name="select-search"]')).not.toBeNull(),
    )
    const content = document.querySelector('[data-slot="combobox-content"]')
    expect(content?.closest('[role="dialog"]')).not.toBeNull()
    expect(content?.querySelectorAll('[data-slot="combobox-item"]').length).toBe(ITEMS.length)
  })

  test('renders closed with no provider; the input is named', () => {
    const { container, getByRole } = render(<Cities />)
    expect(slots(container)).toEqual(['combobox', 'combobox-input', 'combobox-form-input'])
    expect(getByRole('combobox', { name: 'City' }).tagName).toBe('INPUT')
  })

  test('server render keeps the slots', () => {
    const html = renderToString(<Cities />)
    expect(html).toContain('data-slot="combobox"')
    expect(html).toContain('data-slot="combobox-input"')
  })

  test('open, the popup lists the items under combobox-item', async () => {
    await open(<Cities defaultOpen />)
    expect(
      [...document.querySelectorAll('[data-slot="combobox-item"]')].map((e) => e.textContent),
    ).toEqual(ITEMS)
  })

  test('chips: selected values render as chips whose remove buttons are named', async () => {
    await open(
      <Combobox multiple items={ITEMS} defaultValue={['Berlin', 'Munich']}>
        <ComboboxChips aria-label="Cities" placeholder="Add" />
        <ComboboxContent>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxContent>
      </Combobox>,
    )
    expect(
      [...document.querySelectorAll('[data-slot="combobox-chip"]')].map((e) => e.textContent),
    ).toEqual(['Berlin', 'Munich'])
    expect(
      [...document.querySelectorAll('[data-slot="combobox-chip"] button')].map((e) =>
        e.getAttribute('aria-label'),
      ),
    ).toEqual(['Remove Berlin', 'Remove Munich'])
  })

  test('the remove name comes from the message key combobox.remove', async () => {
    await open(
      <IntlScope messages={{ 'common.remove': (_f, label) => `${label} entfernen` }}>
        <Combobox multiple items={ITEMS} defaultValue={['Berlin']}>
          <ComboboxChips aria-label="Cities" />
        </Combobox>
      </IntlScope>,
    )
    expect(
      document.querySelector('[data-slot="combobox-chip"] button')?.getAttribute('aria-label'),
    ).toBe('Berlin entfernen')
  })
})

describe('autocomplete popup semantics', () => {
  test('an inline popup is no unnamed dialog: presentation, and axe finds no aria-dialog-name', async () => {
    await open(
      <Autocomplete items={ITEMS} inline defaultOpen>
        <AutocompleteInput aria-label="City" />
        <AutocompleteContent>
          {(item: string) => (
            <AutocompleteItem key={item} value={item}>
              {item}
            </AutocompleteItem>
          )}
        </AutocompleteContent>
      </Autocomplete>,
    )
    const popup = document.querySelector('[data-slot="autocomplete-content"]')
    expect(popup).not.toBeNull()
    const result = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    })
    const unnamed = result.violations
      .filter((v) => v.id === 'aria-dialog-name')
      .flatMap((v) => v.nodes.map((n) => n.target.join(' ')))
    expect({ role: popup?.getAttribute('role') ?? null, unnamed }).toEqual({
      role: 'presentation',
      unnamed: [],
    })
  })
})

describe('autocomplete', () => {
  test('renders, opens and lists suggestions under autocomplete-item', async () => {
    await open(
      <Autocomplete items={ITEMS} defaultOpen>
        <AutocompleteInput aria-label="City" />
        <AutocompleteContent>
          {(item: string) => (
            <AutocompleteItem key={item} value={item}>
              {item}
            </AutocompleteItem>
          )}
        </AutocompleteContent>
      </Autocomplete>,
    )
    expect(document.querySelector('[data-slot="autocomplete"]')).not.toBeNull()
    expect(document.querySelectorAll('[data-slot="autocomplete-item"]').length).toBe(3)
  })

  test('comboboxParts lists every slot the module can render', () => {
    expect(Object.keys(comboboxParts)).toEqual([
      'combobox',
      'combobox-input',
      'combobox-content',
      'combobox-item',
      'combobox-chips',
      'combobox-chip',
      'autocomplete',
      'autocomplete-input',
      'autocomplete-content',
      'autocomplete-item',
    ])
  })
})

const type = async (input: HTMLElement, text: string): Promise<void> => {
  await act(async () => {
    fireEvent.focus(input)
    fireEvent.input(input, { target: { value: text }, inputType: 'insertText' })
  })
}

const createRow = (): Element | undefined =>
  [...document.querySelectorAll('[data-slot="combobox-item"]')].find((e) =>
    (e.textContent ?? '').startsWith('Create'),
  )

function Tags(props: {
  onCreate: (text: string) => string
  seen?: (v: string[]) => void
}): ReactElement {
  const [value, setValue] = useState<string[]>([])
  return (
    <Combobox
      multiple
      items={ITEMS}
      value={value}
      onValueChange={(next) => {
        setValue(next)
        props.seen?.(next)
      }}
      onCreate={props.onCreate}
    >
      <ComboboxChips aria-label="Tags" placeholder="Add" />
      <ComboboxContent empty="No results">
        {(item: string) => (
          <ComboboxItem key={item} value={item}>
            {item}
          </ComboboxItem>
        )}
      </ComboboxContent>
    </Combobox>
  )
}

describe('creatable combobox', () => {
  test('an unknown text then Enter calls onCreate and the new chip appears', async () => {
    const made: string[] = []
    const seen: string[][] = []
    const { getByRole } = render(
      <Tags
        onCreate={(text) => {
          made.push(text)
          return text
        }}
        seen={(v) => seen.push(v)}
      />,
    )
    const input = getByRole('combobox', { name: 'Tags' })
    await type(input, '  Design  ')
    expect(createRow()?.textContent).toBe('Create "Design"')
    expect(document.querySelector('[data-slot="combobox-content"]')?.textContent).not.toContain(
      'No results',
    )
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(made).toEqual(['Design'])
    expect(seen.at(-1)).toEqual(['Design'])
    expect(
      [...document.querySelectorAll('[data-slot="combobox-chip"]')].map((e) => e.textContent),
    ).toEqual(['Design'])
    expect((input as HTMLInputElement).value).toBe('')
  })

  test('clicking the row creates too, and the created value joins the existing ones', async () => {
    const seen: string[][] = []
    const { getByRole } = render(<Tags onCreate={(text) => text} seen={(v) => seen.push(v)} />)
    await type(getByRole('combobox', { name: 'Tags' }), 'Brand new')
    await act(async () => {
      fireEvent.click(createRow() as Element)
    })
    await type(getByRole('combobox', { name: 'Tags' }), 'Another')
    await act(async () => {
      fireEvent.click(createRow() as Element)
    })
    expect(seen.at(-1)).toEqual(['Brand new', 'Another'])
  })

  test('a known label shows no create row, whatever the case', async () => {
    const { getByRole } = render(<Tags onCreate={(text) => text} />)
    const input = getByRole('combobox', { name: 'Tags' })
    await type(input, 'Berlin')
    expect(createRow()).toBeUndefined()
    await type(input, 'bERLIN')
    expect(createRow()).toBeUndefined()
  })

  test('empty or blank text shows no create row', async () => {
    const { getByRole } = render(<Tags onCreate={(text) => text} />)
    const input = getByRole('combobox', { name: 'Tags' })
    await type(input, '   ')
    expect(createRow()).toBeUndefined()
  })

  test('without onCreate the row never shows', async () => {
    const { getByRole } = render(
      <Combobox multiple items={ITEMS}>
        <ComboboxChips aria-label="Tags" />
        <ComboboxContent empty="No results">
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxContent>
      </Combobox>,
    )
    await type(getByRole('combobox', { name: 'Tags' }), 'Zzz')
    expect(createRow()).toBeUndefined()
  })

  test('grouped items are not creatable: no row, onCreate never called', async () => {
    let created = 0
    const groups = [{ value: 'North', items: ['Hamburg'] }]
    const { getByRole } = render(
      <Combobox
        multiple
        items={groups}
        onCreate={(text) => {
          created += 1
          return text
        }}
      >
        <ComboboxChips aria-label="Tags" />
        <ComboboxContent empty="No results">
          {(group: { value: string }) => <div key={group.value}>{group.value}</div>}
        </ComboboxContent>
      </Combobox>,
    )
    await type(getByRole('combobox', { name: 'Tags' }), 'Zzz')
    expect(createRow()).toBeUndefined()
    expect(created).toBe(0)
  })

  test('the row text comes from the message key combobox.create', async () => {
    const { getByRole } = render(
      <IntlScope messages={{ 'combobox.create': (_f, text) => `${text} anlegen` }}>
        <Tags onCreate={(text) => text} />
      </IntlScope>,
    )
    await type(getByRole('combobox', { name: 'Tags' }), 'Neu')
    expect(
      [...document.querySelectorAll('[data-slot="combobox-item"]')].map((e) => e.textContent),
    ).toContain('Neu anlegen')
  })

  test('single mode selects the created value', async () => {
    const seen: (string | null)[] = []
    const { getByRole } = render(
      <Combobox
        items={ITEMS}
        onValueChange={(next) => seen.push(next)}
        onCreate={(text) => text.toUpperCase()}
      >
        <ComboboxInput aria-label="City" />
        <ComboboxContent empty="No results">
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxContent>
      </Combobox>,
    )
    const input = getByRole('combobox', { name: 'City' })
    await type(input, 'Bremen')
    expect(createRow()?.textContent).toBe('Create "Bremen"')
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(seen).toEqual(['BREMEN'])
  })

  test('a controlled text takes the created label', async () => {
    const texts: string[] = []
    function Controlled(): ReactElement {
      const [text, setText] = useState('')
      return (
        <Combobox
          items={ITEMS}
          inputValue={text}
          onInputValueChange={(next) => {
            texts.push(next)
            setText(next)
          }}
          onCreate={(typed) => typed.toUpperCase()}
        >
          <ComboboxInput aria-label="City" />
          <ComboboxContent>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxContent>
        </Combobox>
      )
    }
    const { getByRole } = render(<Controlled />)
    const input = getByRole('combobox', { name: 'City' }) as HTMLInputElement
    await type(input, 'Bremen')
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    expect(texts).toEqual(['Bremen', 'BREMEN'])
    expect(input.value).toBe('BREMEN')
  })
})

describe('a suggestion whose row says more than its value', () => {
  test('writes the value into the field when chosen', async () => {
    let written = ''
    const { getByRole } = render(
      <Autocomplete items={['Berlin']} onValueChange={(next) => (written = next)}>
        <AutocompleteInput aria-label="City" />
        <AutocompleteContent empty="No results">
          {(item: string) => (
            <AutocompleteItem key={item} value={item}>
              <span>{item}</span>
              <span>Germany</span>
            </AutocompleteItem>
          )}
        </AutocompleteContent>
      </Autocomplete>,
    )
    await type(getByRole('combobox', { name: 'City' }), 'Ber')
    await act(async () => {
      fireEvent.click(document.querySelector('[data-slot="autocomplete-item"]')!)
    })
    expect(written).toBe('Berlin')
  })

  test('two suggestions that read the same stay two rows, and the highlight reports the item', async () => {
    const cities = [
      { id: 1, label: 'Springfield', state: 'Illinois' },
      { id: 2, label: 'Springfield', state: 'Ohio' },
    ]
    const seen: unknown[] = []
    let written = ''
    const { getByRole } = render(
      <Autocomplete
        items={cities}
        onValueChange={(next) => (written = next)}
        onItemHighlighted={(item) => seen.push(item)}
      >
        <AutocompleteInput aria-label="City" />
        <AutocompleteContent>
          {(city: (typeof cities)[number]) => (
            <AutocompleteItem key={city.id} value={city}>
              {city.label}, {city.state}
            </AutocompleteItem>
          )}
        </AutocompleteContent>
      </Autocomplete>,
    )
    const input = getByRole('combobox', { name: 'City' })
    await type(input, 'Spring')
    const lit = (): (string | null)[] =>
      [...document.querySelectorAll('[data-slot="autocomplete-item"][data-highlighted]')].map(
        (row) => row.textContent,
      )
    await act(async () => fireEvent.keyDown(input, { key: 'ArrowDown' }))
    expect(lit()).toEqual(['Springfield, Illinois'])
    await act(async () => fireEvent.keyDown(input, { key: 'ArrowDown' }))
    expect(lit()).toEqual(['Springfield, Ohio'])
    expect(seen.at(-1)).toBe(cities[1])
    await act(async () => fireEvent.click(document.querySelector('[data-highlighted]')!))
    expect(written).toBe('Springfield')
  })

  test('a chosen combobox item shows its label in the field, not the row', async () => {
    const berlin = { value: 'ber', label: 'Berlin' }
    const { getByRole } = render(
      <Combobox items={[berlin]}>
        <ComboboxInput aria-label="City" />
        <ComboboxContent>
          {(city: typeof berlin) => (
            <ComboboxItem key={city.value} value={city}>
              {city.label} Germany
            </ComboboxItem>
          )}
        </ComboboxContent>
      </Combobox>,
    )
    const input = getByRole('combobox', { name: 'City' }) as HTMLInputElement
    await type(input, 'Ber')
    await act(async () => fireEvent.click(document.querySelector('[data-slot="combobox-item"]')!))
    expect(input.value).toBe('Berlin')
  })
})

describe('grouped items in the parts form', () => {
  const groups = [
    { value: 'North', items: ['Hamburg', 'Kiel'] },
    { value: 'South', items: ['Munich'] },
  ]
  const drawn = (group: { value: string; items: string[] }): ReactElement => (
    <div key={group.value}>
      <p>{group.value}</p>
      {group.items.map((item) => (
        <ComboboxItem key={item} value={item}>
          {item}
        </ComboboxItem>
      ))}
    </div>
  )
  const rows = (slot: string): (string | null)[] =>
    [...document.querySelectorAll(`[data-slot="${slot}"]`)].map((row) => row.textContent)

  test('typing filters inside the groups and drops an emptied group', async () => {
    const { getByRole, queryByText } = render(
      <Combobox items={groups}>
        <ComboboxInput aria-label="City" />
        <ComboboxContent empty="No results">{drawn}</ComboboxContent>
      </Combobox>,
    )
    await type(getByRole('combobox', { name: 'City' }), 'Ham')
    expect(rows('combobox-item')).toEqual(['Hamburg'])
    expect(queryByText('South')).toBeNull()
  })

  test('an autocomplete filters the same way', async () => {
    const { getByRole } = render(
      <Autocomplete items={groups}>
        <AutocompleteInput aria-label="City" />
        <AutocompleteContent empty="No results">
          {(group: { value: string; items: string[] }) => (
            <div key={group.value}>
              {group.items.map((item) => (
                <AutocompleteItem key={item} value={item}>
                  {item}
                </AutocompleteItem>
              ))}
            </div>
          )}
        </AutocompleteContent>
      </Autocomplete>,
    )
    await type(getByRole('combobox', { name: 'City' }), 'Mun')
    expect(rows('autocomplete-item')).toEqual(['Munich'])
  })

  test('a chosen plain object submits as JSON', async () => {
    const berlin = { label: 'Berlin', code: 'BER' }
    const { container } = render(
      <form>
        <Combobox name="city" items={[berlin]} defaultValue={berlin}>
          <ComboboxInput aria-label="City" />
        </Combobox>
      </form>,
    )
    await act(async () => {})
    expect(new FormData(container.querySelector('form')!).get('city')).toBe(JSON.stringify(berlin))
  })
})

describe('hit floors', () => {
  test('the inner input of the combobox and autocomplete boxes fills the box height', () => {
    for (const table of [comboboxInputVariants(), autocompleteInputVariants()]) {
      expect(table).toContain('[&_input]:self-stretch')
      expect(table).toContain('[&_input]:-my-px')
    }
  })

  test('the chip remove button carries a 24px hit area, 44px on a coarse pointer', async () => {
    await open(
      <Combobox multiple items={ITEMS} defaultValue={['Berlin']}>
        <ComboboxChips aria-label="Cities" />
      </Combobox>,
    )
    const cls = document.querySelector('[data-slot="combobox-chip"] button')?.className ?? ''
    for (const token of [
      'relative',
      'after:absolute',
      'after:top-1/2',
      'after:left-1/2',
      'after:size-6',
      'after:-translate-1/2',
      'pointer-coarse:after:size-11',
    ]) {
      expect(cls.split(' ')).toContain(token)
    }
    expect(comboboxChipVariants()).toContain('h-5')
  })
})

describe('combobox Escape on a closed list', () => {
  const field = (label: string): HTMLInputElement => {
    const el = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)
    if (el === null) throw new Error(`no input named ${label}`)
    return el
  }

  // Keys that reach the document: an Escape the field stops never gets here.
  const documentKeys = (): { keys: string[]; stop: () => void } => {
    const keys: string[] = []
    const onKey = (event: KeyboardEvent): void => {
      keys.push(event.key)
    }
    document.addEventListener('keydown', onKey)
    return { keys, stop: () => document.removeEventListener('keydown', onKey) }
  }

  const chipLabels = (): string[] =>
    [...document.querySelectorAll('[data-slot="combobox-chip"]')].map((el) => el.textContent ?? '')

  const chips = (changes: unknown[], keepOnEscape: boolean): ReactElement => (
    <Combobox
      multiple
      items={ITEMS}
      defaultValue={['Berlin', 'Hamburg']}
      {...(keepOnEscape && { keepOnEscape })}
      onValueChange={(next: unknown) => changes.push(next)}
    >
      <ComboboxChips aria-label="Cities" />
      <ComboboxContent>
        {(item: string) => (
          <ComboboxItem key={item} value={item}>
            {item}
          </ComboboxItem>
        )}
      </ComboboxContent>
    </Combobox>
  )

  for (const keepOnEscape of [false, true]) {
    test(`keeps the values and lets Escape reach a parent (keepOnEscape ${keepOnEscape})`, async () => {
      const changes: unknown[] = []
      const keys = documentKeys()
      await open(chips(changes, keepOnEscape))
      await act(async () => {
        fireEvent.keyDown(field('Cities'), { key: 'Escape' })
      })
      keys.stop()
      expect(changes).toEqual([])
      expect(chipLabels()).toEqual(['Berlin', 'Hamburg'])
      expect(keys.keys).toEqual(['Escape'])
    })
  }

  for (const [form, list] of [
    ['chips', chips([], false)],
    [
      'options',
      <Combobox key="o" aria-label="Cities" options={[{ value: 'a', label: 'Alpha' }]} />,
    ],
  ] as const) {
    test(`Escape on an open list closes it and reaches no parent (${form})`, async () => {
      await open(list)
      await act(async () => {
        fireEvent.keyDown(field('Cities'), { key: 'ArrowDown' })
      })
      expect(field('Cities').getAttribute('aria-expanded')).toBe('true')
      const keys = documentKeys()
      await act(async () => {
        fireEvent.keyDown(field('Cities'), { key: 'Escape' })
      })
      keys.stop()
      expect(field('Cities').getAttribute('aria-expanded')).toBe('false')
      expect(keys.keys).toEqual([])
    })
  }

  test('a single combobox keeps its value and its text (options form)', async () => {
    const changes: unknown[] = []
    const keys = documentKeys()
    await open(
      <Combobox
        aria-label="Tags"
        options={[{ value: 'a', label: 'Alpha' }]}
        defaultValue="a"
        onValueChange={(next: unknown) => changes.push(next)}
      />,
    )
    await act(async () => {
      fireEvent.keyDown(field('Tags'), { key: 'Escape' })
    })
    keys.stop()
    expect(changes).toEqual([])
    expect(field('Tags').value).toBe('Alpha')
    expect(keys.keys).toEqual(['Escape'])
  })
})

test('a created value the caller adds to items is listed once', async () => {
  function Growing(): ReactElement {
    const [items, setItems] = useState(['Berlin'])
    return (
      <Combobox
        multiple
        items={items}
        onCreate={(text) => {
          setItems((current) => [...current, text])
          return text
        }}
      >
        <ComboboxChips aria-label="Tags" />
        <ComboboxContent empty="No results">
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxContent>
      </Combobox>
    )
  }
  const { getByRole } = render(<Growing />)
  const input = getByRole('combobox', { name: 'Tags' })
  await type(input, 'Design')
  await act(async () => {
    fireEvent.click(createRow() as Element)
  })
  await type(input, 'Des')
  const rows = [...document.querySelectorAll('[data-slot="combobox-item"]')].map(
    (e) => e.textContent,
  )
  expect(rows.filter((row) => row === 'Design')).toHaveLength(1)
})

describe('combobox options that arrive after mount', () => {
  const inputOf = (label: string): HTMLInputElement => {
    const el = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)
    if (el === null) throw new Error(`no input named ${label}`)
    return el
  }

  test('a single options combobox shows the label of its value once the options arrive', () => {
    const segment = (options: ListSource<string>): ReactElement => (
      <Combobox
        aria-label="Segment"
        options={options}
        value="tier_4"
        onValueChange={() => undefined}
      />
    )
    const { rerender } = render(segment([]))
    expect(inputOf('Segment').value).toBe('tier_4')
    rerender(segment([{ label: 'Tiers', options: [{ value: 'tier_4', label: 'Live tier' }] }]))
    expect(inputOf('Segment').value).toBe('Live tier')
  })
})

const PRODUCTS = [
  { label: 'Used last', options: [{ value: 'argo', label: 'Argo' }] },
  {
    label: 'Apps',
    options: [
      { value: 'argo', label: 'Argo' },
      { value: 'blog', label: 'Blog' },
    ],
  },
]

function Picker({ present }: { present?: 'sheet' }): ReactElement {
  const [several, setSeveral] = useState(false)
  const [value, setValue] = useState<readonly string[]>([])
  return (
    <Combobox<string, boolean>
      aria-label="For"
      trigger="button"
      placeholder="Several products"
      {...(present !== undefined && { present })}
      multiple={several}
      value={several ? [...value] : (value[0] ?? null)}
      onValueChange={(next) => setValue(next === null ? [] : [next].flat())}
      options={PRODUCTS}
      trailing={(option) => <span data-testid="state">{option.value} quiet</span>}
      footer={{
        label: several ? 'One product only' : 'Choose several',
        onSelect: () => setSeveral(!several),
      }}
    />
  )
}

const trigger = (): HTMLElement =>
  document.querySelector('[data-slot="combobox-trigger"]') as HTMLElement
const rows = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('[data-name="option-row"]'),
]
const footer = (): HTMLElement =>
  document.querySelector('[data-slot="combobox-footer"] button') as HTMLElement
const press = async (node: HTMLElement | undefined): Promise<void> => {
  await act(async () => {
    fireEvent.click(node as HTMLElement)
  })
}

describe('a button-triggered combobox', () => {
  for (const present of [undefined, 'sheet'] as const) {
    test(`${present ?? 'popup'}: search on top, trailing state, a footer that stays open`, async () => {
      await open(<Picker {...(present !== undefined && { present })} />)
      expect(trigger().textContent).toBe('Several products')
      await press(trigger())
      await waitFor(() => expect(rows()).toHaveLength(3))
      expect(document.querySelector('[data-name="select-search"]')).not.toBeNull()
      expect(document.querySelectorAll('[data-testid="state"]')).toHaveLength(3)
      expect(footer().textContent).toBe('Choose several')

      await press(rows()[2])
      await waitFor(() => expect(trigger().textContent).toBe('Blog'))
      if (present === undefined) expect(rows()).toHaveLength(0)
    })

    test(`${present ?? 'popup'}: several choices stay open and are all shown`, async () => {
      await open(<Picker {...(present !== undefined && { present })} />)
      await press(trigger())
      await waitFor(() => expect(footer()).not.toBeNull())
      await press(footer())
      expect(footer().textContent).toBe('One product only')
      await press(rows()[1])
      await press(rows()[2])
      expect(rows()).toHaveLength(3)
      expect(trigger().textContent).toBe('Argo, Blog')
    })
  }

  test('the open popup has no axe violation', async () => {
    await open(<Picker />)
    await press(trigger())
    await waitFor(() => expect(footer()).not.toBeNull())
    const result = await axe.run(document.body, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    })
    expect(result.violations.map((v) => v.id)).toEqual([])
  })
})

test('a button combobox open from the first render in a dialog stays open', async () => {
  const changes: boolean[] = []
  render(
    <Dialog open>
      <DialogContent title="Outer">
        <Combobox
          trigger="button"
          aria-label="Product"
          options={[{ value: 'a', label: 'Alpha' }]}
          open
          onOpenChange={(next) => changes.push(next)}
        />
      </DialogContent>
    </Dialog>,
  )
  await waitFor(() => expect(document.querySelectorAll('[role="option"]')).toHaveLength(1))
  await frame()
  await settle()
  expect(changes).toEqual([])
  expect(document.activeElement?.getAttribute('data-name')).toBe('select-search')
})

describe('row marks of a multiple and a single combobox', () => {
  const PICKS = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
    { value: 'c', label: 'C' },
  ]

  test('an options multiple list ticks a box on every row; one box holds the check', async () => {
    await open(<Combobox multiple open aria-label="For" options={PICKS} defaultValue={['a']} />)
    await waitFor(() =>
      expect(document.querySelectorAll('[data-name="option-row"]')).toHaveLength(3),
    )
    const boxes = [...document.querySelectorAll('[data-slot="option-tick"]')]
    expect(boxes).toHaveLength(PICKS.length)
    expect(boxes.filter((box) => box.querySelector('svg') !== null)).toHaveLength(1)
  })

  test('a parts multiple list ticks a box on every item; one box holds the check', async () => {
    await open(
      <Combobox multiple open items={ITEMS} defaultValue={['Berlin']}>
        <ComboboxChips aria-label="Cities" />
        <ComboboxContent>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxContent>
      </Combobox>,
    )
    await waitFor(() =>
      expect(document.querySelectorAll('[data-slot="combobox-item"]')).toHaveLength(ITEMS.length),
    )
    const boxes = [...document.querySelectorAll('[data-slot="option-tick"]')]
    expect(boxes).toHaveLength(ITEMS.length)
    expect(boxes.filter((box) => box.querySelector('svg') !== null)).toHaveLength(1)
  })

  test('a single options list keeps its check and draws no tick box', async () => {
    await open(<Combobox open aria-label="For" options={PICKS} defaultValue="a" />)
    await waitFor(() =>
      expect(document.querySelectorAll('[data-name="option-row"]')).toHaveLength(3),
    )
    expect(document.querySelectorAll('[data-slot="option-tick"]')).toHaveLength(0)
    const checks = [...document.querySelectorAll('[data-slot="option-check"]')]
    expect(checks.filter((check) => check.querySelector('svg') !== null)).toHaveLength(1)
  })
})
