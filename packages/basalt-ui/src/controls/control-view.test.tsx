/**
 * `ControlView`: the override cue is text and a reset that restores the global, in every
 * presentation; one renderer per kind, with its `as` hints.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { ControlPresentationContext } from './control-frame'
import { ControlView } from './control-view'
import type { ControlPresentation } from './contract'
import { defineControlKind } from './control-kind'
import { memoryHandle, widgetHandle } from './control-view.handles'
import { filters } from './filter-slot'
import { filter } from './spec'

afterEach(cleanup)

const RANGES = [
  { value: '24h', label: 'Last 24 h' },
  { value: '7d', label: 'Last 7 days' },
]

const show = (node: React.ReactElement, presentation?: ControlPresentation) =>
  render(
    presentation === undefined ? (
      node
    ) : (
      <ControlPresentationContext value={presentation}>{node}</ControlPresentationContext>
    ),
  )

describe('the override cue', () => {
  for (const presentation of ['pill', 'row', 'inline'] as const) {
    test(`${presentation}: an override shows Local and the inherited value as text`, () => {
      const handle = widgetHandle('w.latency.range', '24h', {
        kind: 'enum',
        options: RANGES,
        override: '7d',
      })
      const { container } = show(<ControlView spec={filter(handle, 'Range')} />, presentation)
      const view = container.querySelector<HTMLElement>('[data-slot="control-view"]')!
      expect(view.dataset['source']).toBe('override')
      const badge = container.querySelector<HTMLElement>('[data-slot="override-badge"]')!
      expect(badge.textContent).toBe('Local')
      expect(badge.title).toBe('Overrides global: Last 24 h')
      expect(container.querySelector('[data-slot="override-reset"]')).not.toBeNull()
    })
  }

  test('row prints the sentence and the Use global button', () => {
    const handle = widgetHandle('w.latency.range', '24h', {
      kind: 'enum',
      options: RANGES,
      override: '7d',
    })
    const { container, getByRole } = show(<ControlView spec={filter(handle, 'Range')} />, 'row')
    expect(container.querySelector('[data-slot="override-note"]')?.textContent).toBe(
      'Overrides global: Last 24 h',
    )
    expect(getByRole('button', { name: 'Use global' }).textContent).toBe('Use global')
  })

  test('inline and pill name the reset for its control', () => {
    const handle = widgetHandle('w.latency.range', '24h', {
      kind: 'enum',
      options: RANGES,
      override: '7d',
    })
    const { getByRole } = show(<ControlView spec={filter(handle, 'Range')} />, 'inline')
    expect(getByRole('button', { name: 'Reset Range to global' })).toBeTruthy()
  })

  test('Reset restores the global and the cue goes away', () => {
    const handle = widgetHandle('w.latency.range', '24h', {
      kind: 'enum',
      options: RANGES,
      override: '7d',
    })
    const { container, getByRole } = show(<ControlView spec={filter(handle, 'Range')} />, 'inline')
    expect(container.textContent).toContain('Last 7 days')
    fireEvent.click(getByRole('button', { name: 'Reset Range to global' }))
    expect(handle.clears.count).toBe(1)
    expect(handle.isDefault).toBe(true)
    expect(container.querySelector('[data-slot="override-badge"]')).toBeNull()
    expect(container.querySelector('[data-slot="override-reset"]')).toBeNull()
    expect(container.textContent).toContain('Last 24 h')
    expect(
      container.querySelector<HTMLElement>('[data-slot="control-view"]')!.dataset['source'],
    ).toBe('inherited')
  })

  test('a widget that follows the global shows no cue; moving the global moves it', () => {
    const handle = widgetHandle('w.latency.range', '24h', { kind: 'enum', options: RANGES })
    const { container } = show(<ControlView spec={filter(handle, 'Range')} />, 'inline')
    expect(container.querySelector('[data-slot="override-badge"]')).toBeNull()
    act(() => {
      handle.setGlobal('7d')
    })
    expect(container.textContent).toContain('Last 7 days')
  })

  test('a plain field has source own and no cue', () => {
    const handle = memoryHandle('range', '24h', { kind: 'enum', options: RANGES })
    const { container } = show(<ControlView spec={filter(handle, 'Range')} />)
    const view = container.querySelector<HTMLElement>('[data-slot="control-view"]')!
    expect(view.dataset['source']).toBe('own')
    expect(view.dataset['presentation']).toBe('pill')
    expect(container.querySelector('[data-slot="override-badge"]')).toBeNull()
  })
})

describe('the field name is visible text', () => {
  const OPTIONS = [
    { value: 'all', label: 'All' },
    { value: 'picked', label: 'Picked' },
  ]
  for (const presentation of ['pill', 'row', 'inline'] as const) {
    for (const as of ['select', 'segmented'] as const) {
      test(`${presentation} ${as}: the name shows at the default and at a chosen value`, () => {
        const handle = memoryHandle(`verdict.${presentation}.${as}`, 'all', {
          kind: 'enum',
          options: OPTIONS,
        })
        const { container } = show(
          <ControlView spec={filter(handle, 'Verdict', { as })} />,
          presentation,
        )
        const view = container.querySelector<HTMLElement>('[data-slot="control-view"]')!
        const named = () =>
          [...view.querySelectorAll('span')].some(
            (s) => s.children.length === 0 && s.textContent === 'Verdict',
          )
        expect(named()).toBe(true)
        act(() => {
          handle.put('picked')
        })
        expect(view.textContent).toContain('Picked')
        expect(named()).toBe(true)
      })
    }
  }
})

describe('one renderer per kind', () => {
  test('enum: a select by default, a segmented control with as', () => {
    const handle = memoryHandle('range', '24h', { kind: 'enum', options: RANGES })
    const a = show(<ControlView spec={filter(handle, 'Range')} />)
    expect(a.container.querySelector('[data-slot="select"]')).not.toBeNull()
    a.unmount()
    const b = show(<ControlView spec={filter(handle, 'Range', { as: 'segmented' })} />)
    expect(b.container.querySelector('[data-slot="segmented"]')).not.toBeNull()
    fireEvent.click(b.getByRole('button', { name: 'Last 7 days' }))
    expect(handle.writes).toEqual(['7d'])
  })

  test('enum facets print their counts', () => {
    const handle = memoryHandle('range', '24h', { kind: 'enum', options: RANGES })
    const { container } = show(
      <ControlView
        spec={filter(handle, 'Range', {
          as: 'segmented',
          facets: [
            { value: '24h', count: 12 },
            { value: '7d', count: 3 },
          ],
        })}
      />,
    )
    expect(container.textContent).toContain('Last 24 h (12)')
  })

  test('multi: a combobox by default, segmented with as', () => {
    const handle = memoryHandle<readonly string[]>('regions', [], {
      kind: 'multi',
      options: [
        { value: 'eu', label: 'EU' },
        { value: 'us', label: 'US' },
      ] as never,
    })
    const a = show(<ControlView spec={filter(handle, 'Regions')} />)
    expect(a.container.querySelector('[data-slot="combobox"]')).not.toBeNull()
    a.unmount()
    const b = show(<ControlView spec={filter(handle, 'Regions', { as: 'segmented' })} />)
    fireEvent.click(b.getByRole('button', { name: 'EU' }))
    expect(handle.writes).toEqual([['eu']])
  })

  test('multi: Escape closes the list and the popover and never writes', async () => {
    const handle = memoryHandle<readonly string[]>('regions', [], {
      kind: 'multi',
      options: [
        { value: 'eu', label: 'EU' },
        { value: 'us', label: 'US' },
      ] as never,
    })
    const { container, getByRole } = show(<ControlView spec={filter(handle, 'Regions')} />)
    const input = getByRole('combobox')
    await act(async () => {
      input.focus()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
    })
    await act(async () => {
      fireEvent.click(getByRole('option', { name: 'EU' }))
    })
    expect(handle.writes).toEqual([['eu']])
    // The first Escape closes the list; a second one on the closed field must not unset the filter.
    for (let press = 0; press < 2; press += 1) {
      await act(async () => {
        fireEvent.keyDown(input, { key: 'Escape' })
      })
    }
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(handle.writes).toEqual([['eu']])
    expect(container.querySelector('[data-slot="combobox-chip"]')?.textContent).toBe('EU')
  })

  test('boolean: a switch by default, a checkbox with as', () => {
    const handle = memoryHandle('live', false, { kind: 'boolean' })
    const a = show(<ControlView spec={filter(handle, 'Live')} />)
    fireEvent.click(a.getByRole('switch', { name: 'Live' }))
    expect(handle.writes).toEqual([true])
    a.unmount()
    const b = show(<ControlView spec={filter(handle, 'Live', { as: 'checkbox' })} />)
    expect(b.getByRole('checkbox', { name: 'Live' })).toBeTruthy()
  })

  test('number: a slider with as and bounds, a number field without them', () => {
    const bounded = memoryHandle('n', 5, { kind: 'number', bounds: { min: 0, max: 10 } })
    const a = show(<ControlView spec={filter(bounded, 'Count', { as: 'slider' })} />)
    expect(a.container.querySelector('[data-slot="slider"]')).not.toBeNull()
    a.unmount()
    const open = memoryHandle('n', 5, { kind: 'number' })
    const b = show(<ControlView spec={filter(open, 'Count', { as: 'slider' })} />)
    expect(b.container.querySelector('[data-slot="number-input"]')).not.toBeNull()
  })

  test('number: a slider prints its value', () => {
    const handle = memoryHandle('n', 5, { kind: 'number', bounds: { min: 0, max: 10 } })
    const { container } = show(<ControlView spec={filter(handle, 'Count', { as: 'slider' })} />)
    expect(container.querySelector('[data-slot="slider"]')?.textContent).toContain('5')
  })

  const DIFFICULTY = [
    { value: 0, label: 'Any' },
    { value: 1, label: '1 of 5' },
  ]

  test('number: a catalogue draws a pick that writes a number', async () => {
    const handle = memoryHandle('d', 0, { kind: 'number' })
    const { container, getByRole } = show(
      <ControlView spec={filter(handle, 'Difficulty', { options: DIFFICULTY })} />,
    )
    expect(container.querySelector('[data-slot="number-input"]')).toBeNull()
    expect(container.textContent).toContain('Any')
    await act(async () => {
      fireEvent.click(getByRole('combobox', { name: 'Difficulty' }))
    })
    const item = getByRole('option', { name: '1 of 5' })
    // Base UI selects on pointer up after a pointer down on the item.
    await act(async () => {
      fireEvent.pointerDown(item)
      fireEvent.pointerUp(item)
      fireEvent.click(item)
    })
    expect(handle.writes).toEqual([1])
  })

  test('number: a clearable catalogue pick clears the handle from its clear button', () => {
    const handle = memoryHandle('d', 1, { kind: 'number' })
    const { container } = show(
      <ControlView spec={filter(handle, 'Difficulty', { options: DIFFICULTY, clearable: true })} />,
    )
    fireEvent.click(container.querySelector<HTMLElement>('[data-control-clear]')!)
    expect(handle.clears.count).toBe(1)
  })

  test('number: an `as` that names a form keeps it over the catalogue', () => {
    const handle = memoryHandle('d', 0, { kind: 'number', bounds: { min: 0, max: 5 } })
    const { container } = show(
      <ControlView spec={filter(handle, 'Difficulty', { options: DIFFICULTY, as: 'slider' })} />,
    )
    expect(container.querySelector('[data-slot="slider"]')).not.toBeNull()
  })

  test('number: `as: number` keeps the field over the catalogue', () => {
    const handle = memoryHandle('d', 0, { kind: 'number' })
    const { container } = show(
      <ControlView spec={filter(handle, 'Difficulty', { options: DIFFICULTY, as: 'number' })} />,
    )
    expect(container.querySelector('[data-slot="number-input"]')).not.toBeNull()
  })

  test('string: a date stepper steps from the clock it is given, in its zone', () => {
    const handle = memoryHandle('day', '', { kind: 'string' })
    // 23:30 UTC on the 1st is already the 2nd in Berlin.
    const now = Date.parse('2026-03-01T23:30:00Z')
    const { getByRole } = show(
      <ControlView
        spec={filter(handle, 'Day', { as: 'date-stepper', now, timeZone: 'Europe/Berlin' })}
      />,
    )
    fireEvent.click(getByRole('button', { name: 'Next' }))
    expect(handle.writes).toEqual(['2026-03-03'])
  })

  test('string: a date stepper with as, its next step written and today unset', () => {
    const handle = memoryHandle('day', '2026-03-31', { kind: 'string' })
    const { getByRole } = show(
      <ControlView spec={filter(handle, 'Day', { as: 'date-stepper', unit: 'month' })} />,
    )
    expect(getByRole('group', { name: 'Day' })).toBeTruthy()
    fireEvent.click(getByRole('button', { name: 'Next' }))
    expect(handle.writes).toEqual(['2026-04-30'])
  })

  test('a declared kind draws from the binding the home hands it', () => {
    const handle = memoryHandle('tone', 'calm', {
      kind: 'enum',
      options: [
        { value: 'calm', label: 'Calm' },
        { value: 'loud', label: 'Loud' },
      ],
    })
    const tone = defineControlKind<string>({
      id: 'tone',
      render: (bind, { options }) => (
        <button
          type="button"
          aria-label={bind['aria-label']}
          onClick={() => {
            bind.onValueChange(options[1]?.value ?? null)
          }}
        >
          {bind.value}
        </button>
      ),
    })
    const { getByRole, container } = show(
      <ControlView spec={filter(handle, 'Tone', { as: tone })} />,
    )
    expect(container.querySelector('[data-kind="tone"]')).not.toBeNull()
    const button = getByRole('button', { name: 'Tone' })
    expect(button.textContent).toBe('calm')
    fireEvent.click(button)
    expect(handle.writes).toEqual(['loud'])
  })

  test('string: search type with as', () => {
    const handle = memoryHandle('q', '', { kind: 'string' })
    const { getByLabelText } = show(<ControlView spec={filter(handle, 'Find', { as: 'search' })} />)
    expect((getByLabelText('Find') as HTMLInputElement).type).toBe('search')
  })

  test('range: presets in a select, the day inputs only for custom', () => {
    const handle = memoryHandle(
      'range',
      { preset: '7d' } as { preset: string; from?: string; to?: string },
      {
        kind: 'range',
        options: [
          { value: '7d', label: '7 days' },
          { value: 'custom', label: 'Custom' },
        ] as never,
      },
    )
    const a = show(<ControlView spec={filter(handle, 'Range')} />)
    expect(a.container.querySelector('[data-slot="range-days"]')).toBeNull()
    a.unmount()
    act(() => {
      handle.put({ preset: 'custom', from: '2026-01-01', to: '2026-01-31' })
    })
    const b = show(<ControlView spec={filter(handle, 'Range')} />)
    const from = b.getByLabelText('Range: from') as HTMLInputElement
    expect(from.value).toBe('2026-01-01')
    fireEvent.change(b.getByLabelText('Range: to'), { target: { value: '2026-02-01' } })
    expect(handle.writes).toEqual([{ preset: 'custom', from: '2026-01-01', to: '2026-02-01' }])
    fireEvent.change(b.getByLabelText('Range: to'), { target: { value: '2025-12-01' } })
    expect(handle.writes, 'an inverted range is not written').toHaveLength(1)
  })
})

describe('a range changed from outside while mounted', () => {
  test('replaces the picked custom and its days with the stored value', () => {
    const handle = memoryHandle(
      'range',
      { preset: 'custom', from: '2026-01-01', to: '2026-01-31' } as {
        preset: string
        from?: string
        to?: string
      },
      {
        kind: 'range',
        options: [
          { value: '7d', label: '7 days' },
          { value: 'custom', label: 'Custom' },
        ] as never,
      },
    )
    const { container, getByLabelText } = show(<ControlView spec={filter(handle, 'Range')} />)
    expect((getByLabelText('Range: from') as HTMLInputElement).value).toBe('2026-01-01')
    act(() => {
      handle.put({ preset: '7d' })
    })
    expect(container.querySelector('[data-slot="range-days"]')).toBeNull()
    act(() => {
      handle.put({ preset: 'custom', from: '2026-03-01', to: '2026-03-31' })
    })
    expect((getByLabelText('Range: from') as HTMLInputElement).value).toBe('2026-03-01')
    expect((getByLabelText('Range: to') as HTMLInputElement).value).toBe('2026-03-31')
  })
})

describe('a disabled option', () => {
  const VIEW = [
    { value: 'live', label: 'Live' },
    { value: 'candidate', label: 'Candidate', disabled: true, reason: 'No candidate run yet' },
  ] as const
  const view = () => memoryHandle<string>('view', 'live', { kind: 'enum', options: VIEW })
  const panelOf = (name: string): HTMLElement => {
    const glyph = document.querySelector<HTMLElement>(
      `[data-slot="info-hint"][aria-label="${name}"]`,
    )
    return document.getElementById(glyph?.getAttribute('popovertarget') ?? '')!
  }

  test('a disabled segmented option is disabled and its reason is in the hint', () => {
    const handle = view()
    const { container, getByRole } = show(
      <ControlView spec={filter(handle, 'View', { as: 'segmented', options: VIEW })} />,
    )
    const option = getByRole('button', { name: 'Candidate' })
    expect(option.hasAttribute('data-disabled')).toBe(true)
    fireEvent.click(option)
    expect(handle.writes).toEqual([])
    const glyph = getByRole('button', { name: 'What View means' })
    const control = container.querySelector('[data-slot="segmented"]')!
    expect(control.compareDocumentPosition(glyph) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(glyph)
    expect(panelOf('What View means').textContent).toContain('Candidate: No candidate run yet')
  })

  test('options built in render from query data enable and disable on the next render', () => {
    const handle = memoryHandle<string>('view', 'live', { kind: 'enum', options: VIEW })
    function Bar({ hasCandidate }: { hasCandidate: boolean }) {
      const options = [
        { value: 'live', label: 'Live' },
        hasCandidate
          ? { value: 'candidate', label: 'Candidate' }
          : { value: 'candidate', label: 'Candidate', disabled: true as const, reason: 'No run' },
      ]
      return filters([filter(handle, 'View', { as: 'segmented', options })]).render()
    }
    const { getByRole, rerender } = show(<Bar hasCandidate={false} />)
    const candidate = () => getByRole('button', { name: 'Candidate' })
    expect(candidate().hasAttribute('data-disabled')).toBe(true)
    rerender(<Bar hasCandidate />)
    expect(candidate().hasAttribute('data-disabled')).toBe(false)
    fireEvent.click(candidate())
    expect(handle.writes).toEqual(['candidate'])
  })

  test('a counted option keeps disabled', () => {
    const { getByRole } = show(
      <ControlView
        spec={filter(view(), 'View', {
          as: 'segmented',
          options: VIEW,
          facets: [{ value: 'candidate', count: 4 }],
        })}
      />,
    )
    const option = getByRole('button', { name: 'Candidate (4)' })
    expect(option.hasAttribute('data-disabled')).toBe(true)
    expect(panelOf('What View means').textContent).toContain('Candidate (4): No candidate run yet')
  })

  test('a disabled Select option is not pickable', async () => {
    const handle = view()
    const { getByRole } = show(
      <ControlView spec={filter(handle, 'View', { as: 'select', options: VIEW })} />,
    )
    await act(async () => {
      fireEvent.click(getByRole('combobox', { name: 'View' }))
    })
    const item = getByRole('option', { name: 'Candidate' })
    expect(item.hasAttribute('data-disabled')).toBe(true)
    await act(async () => {
      fireEvent.pointerDown(item)
      fireEvent.pointerUp(item)
      fireEvent.click(item)
    })
    expect(handle.writes).toEqual([])
  })

  test('a disabled multi Combobox item is not pickable', async () => {
    const base = memoryHandle<readonly string[]>('views', [], { kind: 'multi' })
    const handle = { ...base, options: VIEW }
    const { getByRole } = show(<ControlView spec={filter(handle, 'Views', { options: VIEW })} />)
    const input = getByRole('combobox')
    await act(async () => {
      input.focus()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
    })
    const item = getByRole('option', { name: 'Candidate' })
    expect(item.hasAttribute('data-disabled')).toBe(true)
    await act(async () => {
      fireEvent.click(item)
    })
    expect(handle.writes).toEqual([])
  })

  test('no disabled option draws no hint', () => {
    const handle = memoryHandle('range', '24h', { kind: 'enum', options: RANGES })
    const { container } = show(<ControlView spec={filter(handle, 'Range', { as: 'segmented' })} />)
    expect(container.querySelector('[data-slot="info-hint"]')).toBeNull()
  })
})

describe('a control writes when the user is done', () => {
  const slider = () => {
    const handle = memoryHandle('s', 0, { kind: 'number', bounds: { min: 0, max: 10 } })
    const view = show(<ControlView spec={filter(handle, 'Level', { as: 'slider' })} />)
    return { handle, ...view, input: view.getByRole('slider') as HTMLInputElement }
  }

  test('a drag of ten steps shows the draft and writes once on release', async () => {
    const { handle, container, input } = slider()
    const control = container.querySelector<HTMLElement>('[data-slot="slider"] > div')!
    // UI SDK measures the track, not the control around it.
    control.querySelector<HTMLElement>('[data-slot="slider-track"]')!.getBoundingClientRect = () =>
      new DOMRect(0, 0, 100, 10)
    const at = (clientX: number) => ({
      button: 0,
      buttons: 1,
      pointerId: 1,
      isPrimary: true,
      clientX,
      clientY: 5,
    })
    fireEvent.pointerDown(control, at(0))
    for (let step = 1; step <= 10; step++) fireEvent.pointerMove(control, at(step * 10))
    // UI SDK draws the moves once per frame.
    await act(() => new Promise((done) => requestAnimationFrame(() => done(undefined))))
    expect(input.value).toBe('10')
    expect(container.querySelector('output')?.textContent).toBe('10')
    expect(handle.writes).toEqual([])
    fireEvent.pointerUp(document, at(100))
    // The click a browser sends after a drag: UI SDK swallows the next one.
    fireEvent.click(control)
    expect(handle.writes).toEqual([10])
  })

  test('a keyboard step commits', () => {
    const { handle, input } = slider()
    act(() => input.focus())
    fireEvent.keyDown(input, { key: 'ArrowRight' })
    fireEvent.keyUp(input, { key: 'ArrowRight' })
    expect(handle.writes).toEqual([1])
  })

  test('typing the year 2026 writes no earlier year', () => {
    const handle = memoryHandle<{ preset: string; from?: string; to?: string }>(
      'r',
      { preset: 'custom' },
      { kind: 'range', options: RANGES as never },
    )
    const { container } = show(<ControlView spec={filter(handle, 'Range')} />)
    const [from, to] = container.querySelectorAll<HTMLInputElement>('input[type="date"]')
    fireEvent.change(to!, { target: { value: '2026-03-09' } })
    for (const year of ['0002', '0020', '0202', '2026']) {
      fireEvent.change(from!, { target: { value: `${year}-03-01` } })
    }
    expect(handle.writes).toEqual([{ preset: 'custom', from: '2026-03-01', to: '2026-03-09' }])
  })

  test('a clearable pick keeps its trigger through the first pick', async () => {
    const handle = memoryHandle('p', '', { kind: 'string' })
    const { getByRole } = show(
      <ControlView spec={filter(handle, 'Window', { options: RANGES, clearable: true })} />,
    )
    const trigger = getByRole('combobox', { name: 'Window' })
    await act(async () => {
      fireEvent.click(trigger)
    })
    const item = getByRole('option', { name: 'Last 7 days' })
    await act(async () => {
      fireEvent.pointerDown(item)
      fireEvent.pointerUp(item)
      fireEvent.click(item)
    })
    expect(handle.writes).toEqual(['7d'])
    expect(getByRole('combobox', { name: 'Window' })).toBe(trigger)
  })

  test('a numeric catalogue pick says why an option is disabled', () => {
    const handle = memoryHandle('n', 1, { kind: 'number' })
    const options = [
      { value: 1, label: 'One' },
      { value: 2, label: 'Two', disabled: true, reason: 'No data' },
    ]
    const { container } = show(
      <ControlView spec={filter(handle, 'Count', { options: options as never })} />,
    )
    expect(container.querySelector('[data-slot="info-hint"]')).not.toBeNull()
  })
})
