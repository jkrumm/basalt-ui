import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { ChartCard } from '../charts/parts/chart-card'
import { externalField } from '../core/external-field'
import { Input } from '../ui/input'
import { ResetAll } from './control-frame'
import { filterSlot } from './filter-slot'
import { FormField } from './form-field'
import { useLocalControl } from './local-control'
import { spec } from './spec'

afterEach(cleanup)

function Dialog({ onValue }: { onValue?: (value: string) => void }) {
  const draft = useLocalControl('a')
  onValue?.(draft.useValue()[0])
  return (
    <FormField label="Name" control={draft}>
      {(bind) => <Input {...bind} />}
    </FormField>
  )
}

describe('useLocalControl', () => {
  test('FormField control= reads and writes a value that lives in the component', () => {
    const { getByLabelText } = render(<Dialog />)
    const input = getByLabelText('Name') as HTMLInputElement
    expect(input.value).toBe('a')
    fireEvent.change(input, { target: { value: 'ab' } })
    expect((getByLabelText('Name') as HTMLInputElement).value).toBe('ab')
  })

  test('the dirty dot shows while the value differs from its start', () => {
    const { getByLabelText, container } = render(<Dialog />)
    expect(container.querySelector('[data-slot="field-dirty"]')).toBeNull()
    fireEvent.change(getByLabelText('Name'), { target: { value: 'b' } })
    expect(container.querySelector('[data-slot="field-dirty"]')).not.toBeNull()
  })

  test('the value starts over when the component mounts again', () => {
    const first = render(<Dialog />)
    fireEvent.change(first.getByLabelText('Name'), { target: { value: 'zz' } })
    first.unmount()
    const second = render(<Dialog />)
    expect((second.getByLabelText('Name') as HTMLInputElement).value).toBe('a')
  })

  test('given a key and a kind it is a widget handle a card slot takes', () => {
    function Card({ onHandle }: { onHandle?: (handle: ReturnType<typeof useWindow>) => void }) {
      const window = useWindow()
      onHandle?.(window)
      return (
        <ChartCard
          title="Throughput"
          chart={() => null}
          controls={filterSlot([spec(window, 'Window', { as: 'segmented' })])}
        />
      )
    }
    const { getByText, container } = render(<Card />)
    const pressed = () =>
      [...container.querySelectorAll('[data-slot="segmented-item"][data-pressed]')].map(
        (item) => item.textContent,
      )
    expect(container.querySelector('[data-slot="chart-controls"]')).not.toBeNull()
    expect(pressed()).toEqual(['24 h'])
    fireEvent.click(getByText('7 d'))
    expect(pressed()).toEqual(['7 d'])
  })

  test('a multi and a range set back to their start are clean', () => {
    let write = (_multi: string[], _range: { preset: string; from?: string }) => {}
    let clean: boolean[] = []
    function Probe() {
      const multi = useLocalControl(['a', 'b'])
      const range = useLocalControl<{ preset: string; from?: string }>({ preset: '7d' })
      write = (m, r) => {
        multi.useValue()[1](m)
        range.useValue()[1](r)
      }
      clean = [multi.isDefault, range.isDefault]
      return null
    }
    render(<Probe />)
    act(() => write(['a'], { preset: 'custom', from: '2026-01-01' }))
    expect(clean).toEqual([false, false])
    act(() => write(['b', 'a'], { preset: '7d' }))
    expect(clean).toEqual([true, true])
  })

  test('clear() writes the starting value back and isDefault follows it', () => {
    const seen: ReturnType<typeof useWindow>[] = []
    function Probe() {
      seen.push(useWindow())
      return null
    }
    render(<Probe />)
    const [handle] = seen
    expect(handle?.scope).toBe('widget')
    expect(handle?.key).toBe('window')
    expect(handle?.isDefault).toBe(true)
    expect(handle?.useSource()).toEqual({ source: 'own', inherited: undefined })
  })
})

const WINDOWS = [
  { value: '24h', label: '24 h' },
  { value: '7d', label: '7 d' },
] as const

function useWindow() {
  return useLocalControl<'24h' | '7d'>('24h', { key: 'window', kind: 'enum', options: WINDOWS })
}

describe('a list default in a widget or external multi', () => {
  const options = [
    { value: 'eu', label: 'Europe' },
    { value: 'us', label: 'United States' },
  ]
  const fallback: readonly string[] = ['eu']
  let held = fallback
  const listeners = new Set<() => void>()
  const external = externalField<readonly string[]>(
    {
      get: () => held,
      set: (next) => {
        held = next
        for (const cb of listeners) cb()
      },
      subscribe: (cb) => {
        listeners.add(cb)
        return () => listeners.delete(cb)
      },
    },
    { key: 'region', kind: 'multi', fallback },
  )

  function Page({ kind }: { kind: 'local' | 'external' }) {
    const local = useLocalControl<readonly string[]>(['eu'], { key: 'region', kind: 'multi' })
    const handle = kind === 'local' ? local : external
    const [value, set] = handle.useValue()
    return (
      <>
        <button type="button" onClick={() => set([])}>
          empty
        </button>
        <output>{value.join()}</output>
        <ResetAll specs={[spec(handle as never, 'Region', { options })]} />
      </>
    )
  }

  for (const kind of ['local', 'external'] as const) {
    test(`${kind}: emptied, Reset all appears and restores it`, () => {
      const { getByText, queryByText, container } = render(<Page kind={kind} />)
      expect(queryByText('Reset all')).toBeNull()
      fireEvent.click(getByText('empty'))
      fireEvent.click(getByText('Reset all'))
      expect(container.querySelector('output')?.textContent).toBe('eu')
    })
  }

  test('an external list rebuilt with the default members reads as the default', () => {
    const rebuilt = externalField<readonly string[]>(
      { get: () => ['us', 'eu'], set: () => undefined, subscribe: () => () => undefined },
      { key: 'region', kind: 'multi', fallback: ['eu', 'us'] },
    )
    expect(rebuilt.isDefault).toBe(true)
  })
})
