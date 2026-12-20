/** The opened tool step of `ReasoningTrace`: the two blocks, their printing, the cap and the copy. */
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'
import type { ToolView } from './contract'
import { ReasoningTrace } from './reasoning-trace'

afterEach(cleanup)

/** The test DOM lays nothing out: a block is as tall as its lines. */
const own = Object.getOwnPropertyDescriptor(HTMLPreElement.prototype, 'scrollHeight')
beforeAll(() => {
  Object.defineProperty(HTMLPreElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLPreElement) {
      return (this.textContent ?? '').split('\n').length * 20
    },
  })
})
afterAll(() => {
  if (own) Object.defineProperty(HTMLPreElement.prototype, 'scrollHeight', own)
  else Reflect.deleteProperty(HTMLPreElement.prototype, 'scrollHeight')
})

const view = (extra: Partial<ToolView> = {}): ToolView => ({
  state: 'done',
  name: 'weather',
  args: { city: 'Oslo' },
  result: 'ok',
  ...extra,
})

/** An unsettled trace, so the rail stands open with the step on it. */
function step(tool: ToolView) {
  return render(<ReasoningTrace steps={[{ kind: 'tool', view: tool }]} settled={false} />)
}

function open(tool: ToolView) {
  const ui = step(tool)
  fireEvent.click(ui.getByRole('button', { name: /weather/ }))
  const block = (name: string) => ui.getByRole('figure', { name }).querySelector('pre')
  return { ...ui, block }
}

describe('ToolStep', () => {
  test('a done step opens to its arguments and its result', () => {
    const { block } = open(view())
    expect(block('Arguments')?.textContent).toBe('{\n  "city": "Oslo"\n}')
    expect(block('Result')?.textContent).toBe('ok')
  })

  test('the header names the body it controls, which is inert while closed', () => {
    const ui = step(view())
    const header = ui.getByRole('button', { name: /weather/ })
    const body = document.getElementById(header.getAttribute('aria-controls') ?? '')
    expect(body?.hasAttribute('inert')).toBe(true)
    expect(body?.querySelector('pre')).toBeNull()
    fireEvent.click(header)
    expect(header.getAttribute('aria-expanded')).toBe('true')
    expect(header.getAttribute('aria-controls')).toBe(body?.id ?? '')
    expect(body?.hasAttribute('inert')).toBe(false)
  })

  test('a string result holding JSON prints formatted, a JSON number stays as sent', () => {
    expect(open(view({ result: '{"temp":4}' })).block('Result')?.textContent).toBe(
      '{\n  "temp": 4\n}',
    )
    cleanup()
    expect(open(view({ result: '1.10' })).block('Result')?.textContent).toBe('1.10')
  })

  test('a long result is capped until "Show all"', () => {
    const result = Array.from({ length: 400 }, (_, at) => `line ${at}`).join('\n')
    const ui = open(view({ result }))
    const block = ui.block('Result')
    expect(block?.style.maxHeight).toBe('220px')
    fireEvent.click(ui.getByRole('button', { name: 'Show all' }))
    expect(block?.style.maxHeight).toBe('')
    expect(ui.queryByRole('button', { name: 'Show all' })).toBeNull()
    expect(document.activeElement).toBe(block)
  })

  test('Copy writes the printed text', async () => {
    const written: string[] = []
    const secure = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
    const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => void written.push(text) },
      configurable: true,
    })
    const ui = open(view())
    await act(async () => {
      fireEvent.click(ui.getByRole('button', { name: 'Copy Arguments' }))
    })
    expect(written).toEqual(['{\n  "city": "Oslo"\n}'])
    if (secure) Object.defineProperty(window, 'isSecureContext', secure)
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
  })

  test('a running step waits for its result', () => {
    const ui = open(view({ state: 'running', result: undefined }))
    expect(ui.getByRole('figure', { name: 'Result' }).textContent).toContain('Waiting for result…')
    expect(ui.queryByRole('button', { name: 'Copy Result' })).toBeNull()
  })

  test('a failed step opens to its arguments alone', () => {
    const ui = open(view({ state: 'error', result: undefined, error: 'no such city' }))
    expect(ui.queryByRole('figure', { name: 'Result' })).toBeNull()
  })

  test('a step with no arguments and no result has no header button', () => {
    const ui = step(view({ args: undefined, result: undefined }))
    expect(ui.container.textContent).toContain('weather')
    expect(ui.queryByRole('button')).toBeNull()
  })

  test('an empty input is no arguments', () => {
    expect(step(view({ args: {}, result: undefined })).queryByRole('button')).toBeNull()
    cleanup()
    const ui = open(view({ args: {} }))
    expect(ui.queryByRole('figure', { name: 'Arguments' })).toBeNull()
    expect(ui.block('Result')?.textContent).toBe('ok')
  })

  test('markup in a result prints as text', () => {
    const ui = open(view({ result: '<b>x</b>' }))
    expect(ui.block('Result')?.textContent).toBe('<b>x</b>')
    expect(ui.container.querySelector('b')).toBeNull()
  })
})
