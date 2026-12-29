import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import { renderToString } from 'react-dom/server'
import { SuggestInput } from './suggest-input'
import type { SuggestInputProps, Suggestion } from './suggest-input'

const rows: Suggestion[] = [
  { value: 'github', label: 'GitHub', hint: 'code' },
  { value: 'grafana' },
]

let picked: string[] = []
let submitted: string[] = []

function Search(props: Partial<SuggestInputProps>) {
  const [value, setValue] = useState('g')
  return (
    <SuggestInput
      aria-label="Search"
      suggestions={rows}
      onPick={(row) => picked.push(row.value)}
      onSubmit={(text) => submitted.push(text)}
      {...props}
      value={value}
      onValueChange={setValue}
    />
  )
}

function mount(props: Partial<SuggestInputProps> = {}) {
  const view = render(<Search {...props} />)
  const input = view.getByRole('combobox') as HTMLInputElement
  fireEvent.focus(input)
  const key = (name: string, init: Record<string, unknown> = {}) =>
    fireEvent.keyDown(input, { key: name, ...init })
  const active = () => input.getAttribute('aria-activedescendant')
  const selected = () =>
    view.queryAllByRole('option').find((row) => row.getAttribute('aria-selected') === 'true')
      ?.textContent
  return { ...view, input, key, active, selected }
}

afterEach(() => {
  cleanup()
  picked = []
  submitted = []
})

describe('SuggestInput', () => {
  test('lists the rows while focused and closes on blur', () => {
    const view = mount()
    expect(view.getAllByRole('option')).toHaveLength(2)
    expect(view.input.getAttribute('aria-expanded')).toBe('true')
    fireEvent.blur(view.input)
    expect(view.queryByRole('listbox')).toBeNull()
    expect(view.input.getAttribute('aria-expanded')).toBe('false')
  })

  test('arrows walk the rows and pass the typed text between the ends', () => {
    const view = mount()
    view.key('ArrowDown')
    expect(view.selected()).toContain('GitHub')
    view.key('ArrowDown')
    expect(view.selected()).toBe('grafana')
    view.key('ArrowDown')
    expect(view.active()).toBeNull()
    view.key('ArrowUp')
    expect(view.selected()).toBe('grafana')
  })

  test('Enter takes the highlighted row, or submits the typed text', () => {
    const view = mount()
    view.key('Enter')
    expect(submitted).toEqual(['g'])
    view.key('ArrowDown')
    view.key('ArrowDown')
    view.key('Enter')
    expect(picked).toEqual(['github'])
    expect(view.input.value).toBe('github')
    expect(view.queryByRole('listbox')).toBeNull()
  })

  test('autoHighlight makes Enter take the first row', () => {
    const view = mount({ autoHighlight: true })
    expect(view.selected()).toContain('GitHub')
    view.key('ArrowUp')
    expect(view.selected()).toBe('grafana')
    view.key('Enter')
    expect(picked).toEqual(['grafana'])
  })

  test('a composing Enter does nothing', () => {
    const view = mount()
    view.key('Enter', { isComposing: true })
    view.key('Enter', { keyCode: 229 })
    expect(submitted).toEqual([])
  })

  test('Escape closes the list without reaching a parent', () => {
    let escapes = 0
    const view = render(
      <div role="presentation" onKeyDown={() => (escapes += 1)}>
        <Search />
      </div>,
    )
    const input = view.getByRole('combobox')
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(view.queryByRole('listbox')).toBeNull()
    expect(escapes).toBe(0)
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(escapes).toBe(1)
  })

  test('a click picks a row', () => {
    const view = mount()
    fireEvent.click(view.getByText('grafana'))
    expect(picked).toEqual(['grafana'])
    expect(view.input.value).toBe('grafana')
  })

  test('renders closed on the server', () => {
    const html = renderToString(<Search />)
    expect(html).toContain('data-slot="suggest-input"')
    expect(html).not.toContain('listbox')
  })
})
