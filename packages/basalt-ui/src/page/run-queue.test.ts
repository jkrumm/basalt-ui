import { describe, expect, test } from 'bun:test'
import { createRunQueue, RUNS_KEPT } from './run-queue'
import type { RunResult } from './run-queue'

/** A task the test finishes by hand. */
function gated(lanes?: string[], id = 'a') {
  let resolve: (result: RunResult | void) => void = () => {}
  let reject: (error: unknown) => void = () => {}
  let calls = 0
  const task = {
    id,
    label: id,
    lanes,
    run: () => {
      calls += 1
      return new Promise<RunResult | void>((ok, no) => {
        resolve = ok
        reject = no
      })
    },
  }
  return {
    task,
    calls: () => calls,
    resolve: (result?: RunResult) => resolve(result),
    reject: (error: unknown) => reject(error),
  }
}

const settle = () => new Promise((done) => setTimeout(done, 0))
const phases = (queue: ReturnType<typeof createRunQueue>) => queue.runs().map((run) => run.phase)

describe('createRunQueue', () => {
  test('a run goes from running to done and keeps what the task returned', async () => {
    const queue = createRunQueue()
    const one = gated()
    const id = queue.start(one.task)
    expect(queue.runs()[0]).toMatchObject({ id, phase: 'running' })
    one.resolve({ note: 'Dry run', data: 5, steps: [{ label: 'sony.on', ok: true }] })
    await settle()
    expect(queue.runs()[0]).toMatchObject({ phase: 'done', note: 'Dry run', data: 5 })
    expect(queue.runs()[0]?.steps).toHaveLength(1)
  })

  test('a result with an error and a throw both fail the run with their text', async () => {
    const queue = createRunQueue()
    const one = gated()
    const two = gated(undefined, 'b')
    queue.start(one.task)
    queue.start(two.task)
    one.resolve({ error: 'box.wait: still down' })
    two.reject(new Error('network error'))
    await settle()
    expect(queue.runs().map((run) => [run.phase, run.error])).toEqual([
      ['failed', 'network error'],
      ['failed', 'box.wait: still down'],
    ])
  })

  test('a later run on a held lane is called at once and waits', async () => {
    const queue = createRunQueue()
    const first = gated(['room'])
    const second = gated(['room'], 'b')
    queue.start(first.task)
    queue.start(second.task)
    expect(second.calls()).toBe(1)
    expect(phases(queue)).toEqual(['waiting', 'running'])
    expect(queue.runs()[0]?.startedAt).toBeNull()
    first.resolve()
    await settle()
    expect(phases(queue)).toEqual(['running', 'done'])
  })

  test('another lane does not wait, and a run on two lanes waits for both', async () => {
    const queue = createRunQueue()
    const up = gated(['up'])
    const down = gated(['down'], 'b')
    const both = gated(['up', 'down'], 'c')
    queue.start(up.task)
    queue.start(down.task)
    queue.start(both.task)
    expect(phases(queue)).toEqual(['waiting', 'running', 'running'])
    up.resolve()
    await settle()
    expect(phases(queue)[0]).toBe('waiting')
    down.resolve()
    await settle()
    expect(phases(queue)[0]).toBe('running')
  })

  test('only finished runs are dismissed', async () => {
    const queue = createRunQueue()
    const one = gated()
    const id = queue.start(one.task)
    queue.dismiss(id)
    expect(queue.runs()).toHaveLength(1)
    one.resolve({ error: 'no' })
    await settle()
    queue.dismiss(id)
    expect(queue.runs()).toHaveLength(0)
  })

  test('old done runs are dropped, open and failed ones never', async () => {
    const queue = createRunQueue()
    const open = gated(undefined, 'open')
    queue.start(open.task)
    queue.start({ id: 'bad', label: 'bad', run: async () => ({ error: 'no' }) })
    for (let i = 0; i < RUNS_KEPT + 5; i += 1) {
      queue.start({ id: 'quick', label: 'quick', run: async () => {} })
    }
    await settle()
    expect(queue.runs().filter((run) => run.phase === 'done')).toHaveLength(RUNS_KEPT)
    expect(queue.runs().some((run) => run.task === 'open')).toBe(true)
    expect(queue.runs().some((run) => run.task === 'bad')).toBe(true)
  })

  test('the snapshot is stable until something changes', () => {
    const queue = createRunQueue()
    queue.start(gated().task)
    expect(queue.runs()).toBe(queue.runs())
  })
})
