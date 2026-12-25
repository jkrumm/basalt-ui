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

const failed = (extra: Partial<ToolView> = {}): ToolView =>
  view({ state: 'error', result: undefined, error: 'no such city', ...extra })
const header = (ui: ReturnType<typeof step>) => ui.getByRole('button', { name: /weather/ })
const one = (tool: ToolView, settled: boolean) => (
  <ReasoningTrace steps={[{ kind: 'tool', view: tool, key: 'a' }]} settled={settled} />
)
const settledTrace = (tools: ToolView[]) =>
  render(<ReasoningTrace steps={tools.map((v) => ({ kind: 'tool', view: v }))} />)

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
    try {
      const ui = open(view())
      await act(async () => {
        fireEvent.click(ui.getByRole('button', { name: 'Copy Arguments' }))
      })
      expect(written).toEqual(['{\n  "city": "Oslo"\n}'])
    } finally {
      if (secure) Object.defineProperty(window, 'isSecureContext', secure)
      else Reflect.deleteProperty(window, 'isSecureContext')
      if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
      else Reflect.deleteProperty(navigator, 'clipboard')
    }
  })

  test('a running step waits for its result', () => {
    const ui = open(view({ state: 'running', result: undefined }))
    expect(ui.getByRole('figure', { name: 'Result' }).textContent).toContain('Waiting for result…')
    expect(ui.queryByRole('button', { name: 'Copy Result' })).toBeNull()
  })

  test('a failed step stands open on its error and arguments, with no result', () => {
    const ui = step(failed())
    expect(header(ui).getAttribute('aria-expanded')).toBe('true')
    expect(ui.getAllByText('no such city')).toHaveLength(1)
    expect(ui.getByRole('figure', { name: 'Arguments' })).toBeDefined()
    expect(ui.queryByRole('figure', { name: 'Result' })).toBeNull()
  })

  test('a step turning error opens once and stays closed after the reader closes it', () => {
    const ui = render(one(view({ state: 'running', result: undefined }), false))
    expect(header(ui).getAttribute('aria-expanded')).toBe('false')
    ui.rerender(one(failed(), false))
    expect(header(ui).getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(header(ui))
    ui.rerender(one(failed(), false))
    expect(header(ui).getAttribute('aria-expanded')).toBe('false')
    expect(header(ui).textContent).toContain('no such city')
    // Folding remounts the rail; the reader's choice survives it.
    ui.rerender(one(failed(), true))
    fireEvent.click(ui.getByRole('button', { name: /1 failed/ }))
    expect(header(ui).getAttribute('aria-expanded')).toBe('false')
  })

  test('Retry calls onRetry with the view', () => {
    const tool = failed()
    const retried: ToolView[] = []
    const ui = render(
      <ReasoningTrace
        steps={[{ kind: 'tool', view: tool }]}
        settled={false}
        onRetry={(v) => retried.push(v)}
      />,
    )
    fireEvent.click(ui.getByRole('button', { name: 'Retry' }))
    expect(retried).toEqual([tool])
  })

  test('no Retry without onRetry', () => {
    expect(step(failed()).queryByRole('button', { name: 'Retry' })).toBeNull()
  })

  test('a failed step with no error and no arguments leads with the tool name', () => {
    const ui = step({ state: 'error', name: 'weather', args: undefined })
    expect(header(ui).getAttribute('aria-expanded')).toBe('true')
    expect(ui.getByText('weather', { selector: '[data-slot="status"] > span' })).toBeDefined()
  })

  test('the folded line counts the failures', () => {
    expect(settledTrace([view(), failed(), view()]).container.textContent).toBe(
      '3 tools used, 1 failed',
    )
    cleanup()
    expect(settledTrace([view(), view(), view()]).container.textContent).toBe('3 tools used')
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
