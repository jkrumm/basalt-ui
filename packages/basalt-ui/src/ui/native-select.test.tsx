import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { NativeSelect, nativeSelectParts } from './native-select'
import { NativeSelect as FromSelect } from './select'

afterEach(cleanup)

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma', disabled: true },
]

function Controlled(): ReactElement {
  const [value, setValue] = useState('a')
  return (
    <NativeSelect aria-label="Status" options={OPTIONS} value={value} onValueChange={setValue} />
  )
}

/** Every specifier the module reaches at runtime: relative ones are followed, bare ones listed. */
function runtimeImports(entry: string): string[] {
  const bare = new Set<string>()
  const seen = new Set<string>()
  const stack = [join(import.meta.dirname, entry)]
  const transpiler = new Bun.Transpiler({ loader: 'tsx' })
  while (stack.length > 0) {
    const file = stack.pop() as string
    if (seen.has(file)) continue
    seen.add(file)
    for (const { path } of transpiler.scanImports(readFileSync(file, 'utf8'))) {
      if (!path.startsWith('.')) {
        bare.add(path)
        continue
      }
      const base = join(dirname(file), path)
      const next = [`${base}.ts`, `${base}.tsx`].find(existsSync)
      if (next !== undefined) stack.push(next)
    }
  }
  return [...bare]
}

describe('native-select module', () => {
  test('reaches no Base UI or UI SDK, so an entry that draws it never carries Select', () => {
    const reached = runtimeImports('native-select.tsx')
    expect(reached).toContain('class-variance-authority')
    expect(reached.filter((path) => /^@(?:base-ui|ui-sdk)\//.test(path))).toEqual([])
  })

  test('ui/select hands on the same component', () => {
    expect(FromSelect).toBe(NativeSelect)
  })

  test('nativeSelectParts lists the one slot', () => {
    expect([...nativeSelectParts]).toEqual(['native-select'])
  })
})

describe('NativeSelect', () => {
  test('renders a native select with options and a decorative chevron', () => {
    const { container, getByRole } = render(
      <NativeSelect aria-label="Status" options={OPTIONS} defaultValue="b" className="w-40" />,
    )
    const select = getByRole('combobox', { name: 'Status' }) as HTMLSelectElement
    expect(select.tagName).toBe('SELECT')
    expect(select.value).toBe('b')
    expect([...select.options].map((o) => o.disabled)).toEqual([false, false, true])
    expect(container.querySelector('[data-slot="native-select"]')?.className).toContain('w-40')
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  test('option children work and onChange fires with the native event', () => {
    let seen = ''
    const { getByRole } = render(
      <NativeSelect aria-label="Status" onChange={(e) => (seen = e.target.value)}>
        <option value="x">X</option>
        <option value="y">Y</option>
      </NativeSelect>,
    )
    fireEvent.change(getByRole('combobox'), { target: { value: 'y' } })
    expect(seen).toBe('y')
  })

  test('onValueChange fires with the picked value, and onChange still fires', () => {
    let picked = ''
    let changed = ''
    const { getByRole } = render(
      <NativeSelect
        aria-label="Status"
        options={OPTIONS}
        onValueChange={(value) => (picked = value)}
        onChange={(e) => (changed = e.target.value)}
      />,
    )
    fireEvent.change(getByRole('combobox'), { target: { value: 'b' } })
    expect(picked).toBe('b')
    expect(changed).toBe('b')
  })

  test('the picked value reaches a controlled select through onValueChange', () => {
    const { getByRole } = render(<Controlled />)
    fireEvent.change(getByRole('combobox'), { target: { value: 'b' } })
    expect((getByRole('combobox') as HTMLSelectElement).value).toBe('b')
  })

  test('aria-invalid and disabled carry their look on the native select', () => {
    const { getByRole, container } = render(
      <NativeSelect aria-label="Status" options={OPTIONS} aria-invalid="true" disabled />,
    )
    expect(getByRole('combobox').getAttribute('aria-invalid')).toBe('true')
    const wrapper = container.querySelector('[data-slot="native-select"]')?.className ?? ''
    expect(wrapper).toContain('[&_select]:aria-invalid:border-bad')
    expect(wrapper).toContain('[&_select]:disabled:opacity-50')
  })
})
