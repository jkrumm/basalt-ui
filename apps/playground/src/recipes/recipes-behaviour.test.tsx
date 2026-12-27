/**
 * What a copied recipe promises: a field array saves, an AI card ends its request with itself, a
 * stream that fails halfway says so, an exported cell is no formula, the later language switch wins.
 */
import { i18n } from '@lingui/core'
import type { Messages } from '@lingui/core'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ChatTransport, UIMessage, UIMessageChunk } from 'ai'
import { afterEach, describe, expect, test } from 'bun:test'
import { StrictMode } from 'react'
import { AiCard } from './ai-card'
import { Thread } from './chat-thread'
import { toCsv } from './export'
import { LinesForm } from './field-array'
import { DrillMap } from './treemap-drill'

const realFetch = window.fetch
const realGlobalFetch = globalThis.fetch
afterEach(() => {
  cleanup()
  window.fetch = realFetch
  globalThis.fetch = realGlobalFetch
})

describe('field-array recipe', () => {
  test('a save reaches onSave with the typed lines', async () => {
    const saved: { item: string; qty: number }[][] = []
    render(<LinesForm onSave={(lines) => saved.push(lines)} />)
    fireEvent.change(screen.getByLabelText('Item'), { target: { value: 'Lens' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]).toMatchObject([{ item: 'Lens', qty: 1 }])
  })
})

/** A `fetch` that stays open until the test answers it, and rejects when its signal aborts. */
function heldFetch() {
  const calls: { signal: AbortSignal; answer: (text: string) => void }[] = []
  const fake = ((_url: unknown, init: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const signal = init.signal as AbortSignal
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      const answer = (delta: string): void => {
        const frame = `data: ${JSON.stringify({ type: 'text-delta', id: 't', delta })}\n\n`
        const body = new ReadableStream<Uint8Array>({
          start: (c) => c.enqueue(new TextEncoder().encode(frame)),
        })
        resolve(new Response(body, { headers: { 'content-type': 'text/event-stream' } }))
      }
      calls.push({ signal, answer })
    })) as unknown as typeof fetch
  window.fetch = fake
  globalThis.fetch = fake
  return calls
}

describe('ai-card recipe', () => {
  test('unmount aborts the request', async () => {
    const calls = heldFetch()
    const view = render(<AiCard api="/summary" prompt="Summarise." />)
    await waitFor(() => expect(calls).toHaveLength(1))
    view.unmount()
    expect(calls[0]!.signal.aborted).toBe(true)
  })

  test('under StrictMode the second request stays loading', async () => {
    const calls = heldFetch()
    const { container } = render(
      <StrictMode>
        <AiCard api="/summary" prompt="Summarise." />
      </StrictMode>,
    )
    await waitFor(() => expect(calls.length).toBeGreaterThan(1))
    expect(calls[0]!.signal.aborted).toBe(true)
    await act(async () => calls.at(-1)!.answer('Three runs.'))
    await waitFor(() => expect(container.textContent).toContain('Three runs.'))
    expect(container.querySelector('[data-state]')?.getAttribute('data-state')).toBe('streaming')
    expect(calls.at(-1)!.signal.aborted).toBe(false)
  })
})

describe('chat-thread recipe', () => {
  test('a stream that fails after the reply began shows its error', async () => {
    let fail = (): void => {}
    const transport: ChatTransport<UIMessage> = {
      sendMessages: async () =>
        new ReadableStream<UIMessageChunk>({
          start(c) {
            c.enqueue({ type: 'start', messageId: 'a1' })
            c.enqueue({ type: 'text-start', id: 't' })
            c.enqueue({ type: 'text-delta', id: 't', delta: 'Half an answer' })
            fail = () => c.error(new Error('the stream broke'))
          },
        }),
      reconnectToStream: async () => null,
    }
    const view = render(<Thread transport={transport} />)
    const box = screen.getByRole('textbox')
    fireEvent.change(box, { target: { value: 'Hello' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    await waitFor(() => expect(view.container.textContent).toContain('Half an answer'))
    await act(async () => fail())
    await waitFor(() => expect(screen.getByText('the stream broke').closest('.sr-only')).toBeNull())
    expect((box as HTMLTextAreaElement).value).toBe('')
  })
})

describe('export recipe', () => {
  test('a text cell that starts a formula is written as text; a negative number is not', () => {
    const rows = [{ name: '=HYPERLINK("x")', km: -3 }]
    const column = (key: 'name' | 'km', header: string) => ({
      header,
      text: (row: (typeof rows)[number]) => String(row[key]),
      value: (row: (typeof rows)[number]) => row[key],
    })
    const instance = {
      table: { matched: rows, columns: [column('name', 'Name'), column('km', 'km\rtotal')] },
    } as unknown as Parameters<typeof toCsv>[0]
    expect(toCsv(instance)).toBe('Name,"km\rtotal"\n"\'=HYPERLINK(""x"")",-3')
  })
})

describe('localise-app recipe', () => {
  test('the later of two quick switches wins, however the catalogues arrive', async () => {
    // The module activates an empty English catalogue on import: put the suite's own back after.
    const before = { locale: i18n.locale, messages: i18n.messages }
    const { switchLanguage } = await import('./localise-app')
    const set: string[] = []
    const gate = Promise.withResolvers<Messages>()
    const slow = switchLanguage(
      'de',
      () => gate.promise,
      (l) => set.push(l),
    )
    await switchLanguage(
      'fr',
      async () => ({}),
      (l) => set.push(l),
    )
    gate.resolve({})
    await slow
    expect(set).toEqual(['fr'])
    expect(i18n.locale).toBe('fr')
    if (before.locale) i18n.loadAndActivate(before)
  })
})

describe('treemap-drill recipe', () => {
  const data = [
    { group: 'North', part: 'Alpha', open: false, size: 40 },
    { group: 'North', part: 'Alpha', open: true, size: 10 },
    { group: 'South', part: 'Beta', open: false, size: 20 },
  ]
  const tiles = (el: HTMLElement) =>
    el.querySelectorAll('rect[data-ts-key^="basalt-treemap:node"]:not([data-ts-key$=":ring"])')

  test('Enter on a tile opens its group over its parts, All goes back', async () => {
    const { container } = render(
      <div data-motion="reduced">
        <DrillMap data={data} />
      </div>,
    )
    await waitFor(() => expect(tiles(container)).toHaveLength(3))
    const chart = container.querySelector('svg[tabindex]') as SVGSVGElement
    fireEvent.focusIn(chart)
    fireEvent.keyDown(chart, { key: 'ArrowRight' })
    fireEvent.keyDown(chart, { key: 'Enter' })
    await waitFor(() => expect(tiles(container)).toHaveLength(2))
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent).toContain('/ North')
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    await waitFor(() => expect(tiles(container)).toHaveLength(3))
  })
})
