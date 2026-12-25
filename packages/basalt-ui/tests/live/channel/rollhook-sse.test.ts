/**
 * The rollhook `parseSseChunk` cases (log stream: bare `data:` lines, `[DONE]` ends), ported to
 * `createChannel` on the fetch transport.
 *
 * One deliberate difference: the parser is spec-faithful, so a bare `data:` line is a frame whose
 * data is the empty string, not a skipped event. The reader below drops empty lines, which is
 * where rollhook's "no data, no line" rule belongs (a named event with empty data is legitimate).
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { createChannel } from '../../../src/core/channel'
import { fakeScheduler, flush } from './support'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

const isDone = (raw: { data: string }) => raw.data === '[DONE]'

/** A stream that delivers exactly these chunks, then closes. */
function streamOf(chunks: string[]) {
  const enc = new TextEncoder()
  globalThis.fetch = (async () =>
    new Response(
      new ReadableStream({
        async start(c) {
          for (const chunk of chunks) {
            c.enqueue(enc.encode(chunk))
            await new Promise((r) => setTimeout(r, 1))
          }
          c.close()
        },
      }),
      { headers: { 'content-type': 'text/event-stream' } },
    )) as unknown as typeof fetch
}

/** Read lines off a createChannel that is left to retry after the stream closes. */
async function overWire(chunks: string[]) {
  streamOf(chunks)
  const channel = createChannel({ url: '/log', end: isDone, scheduler: fakeScheduler() })
  const lines: string[] = []
  const ac = new AbortController()
  const reading = (async () => {
    for await (const f of channel.frames(ac.signal)) if (f.data !== '') lines.push(String(f.data))
  })()
  await flush(20)
  ac.abort()
  await reading
  return { lines, status: channel.store.getSnapshot().status }
}

describe('ported sse cases on createChannel', () => {
  const run = overWire

  test('parses data lines', async () => {
    const r = await run(['data: one\n\ndata: two\n\n', 'data: [DONE]\n\n'])
    expect(r.lines).toEqual(['one', 'two'])
    expect(r.status).toBe('done')
  })

  test('stops at [DONE] without emitting it', async () => {
    const r = await run(['data: one\n\ndata: [DONE]\n\ndata: after\n\n'])
    expect(r.lines).toEqual(['one'])
    expect(r.status).toBe('done')
  })

  test('ignores blank and comment events', async () => {
    const r = await run([': keepalive\n\n\n\ndata:\n\ndata: x\n\n', 'data: [DONE]\n\n'])
    expect(r.lines).toEqual(['x'])
  })

  test('keeps a partial event across chunk boundaries', async () => {
    const r = await run(['data: hel', 'lo\n', '\ndata: next\n', '\n', 'data: [DONE]\n\n'])
    expect(r.lines).toEqual(['hello', 'next'])
  })

  test('handles [DONE] split across chunks', async () => {
    const r = await run(['data: [DO', 'NE]\n\n'])
    expect(r.lines).toEqual([])
    expect(r.status).toBe('done')
  })
})
