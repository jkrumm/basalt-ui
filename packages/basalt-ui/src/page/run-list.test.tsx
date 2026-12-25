/**
 * `RunButton` and `RunList`: one task seen from its button and from the list, waiting behind a held
 * lane, the failure text and its dismissal, and the live region the ticking time stays out of.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, jest, setSystemTime, test } from 'bun:test'
import { Profiler } from 'react'
import { RunButton } from './run-button'
import { DONE_VISIBLE_MS, RunList } from './run-list'
import { createRunQueue } from './run-queue'
import type { RunQueue, RunResult, RunTask } from './run-queue'

afterEach(() => {
  cleanup()
  jest.useRealTimers()
  setSystemTime()
})

function gated(id: string, label: string, lanes?: string[]) {
  let resolve: (result?: RunResult) => void = () => {}
  const task: RunTask = {
    id,
    label,
    lanes,
    run: () =>
      new Promise<RunResult | void>((done) => {
        resolve = done
      }),
  }
  return { task, resolve: (result?: RunResult) => act(async () => resolve(result)) }
}

function setup(queue: RunQueue, ...tasks: RunTask[]) {
  return render(
    <>
      {tasks.map((task) => (
        <RunButton key={task.id} queue={queue} task={task}>
          {task.label}
        </RunButton>
      ))}
      <RunList queue={queue} />
    </>,
  )
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const row = (phase: string) => document.querySelector(`li [data-run="${phase}"]`)

describe('RunButton and RunList', () => {
  test('a press shows the run on both, and done keeps note and steps', async () => {
    const queue = createRunQueue()
    const on = gated('on', 'TV on')
    setup(queue, on.task)
    const button = screen.getByRole('button', { name: 'TV on' })
    expect(button.getAttribute('data-action')).toBe('idle')
    press('TV on')
    expect(button.getAttribute('data-action')).toBe('running')
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(row('running')?.textContent).toContain('TV on')
    expect(row('running')?.querySelector('[aria-live="off"]')?.textContent).toContain('Running for')
    await on.resolve({ note: 'Dry run', steps: [{ label: 'sony.on', ok: true, detail: 'x' }] })
    expect(button.getAttribute('data-action')).toBe('done')
    expect(button.getAttribute('aria-busy')).toBeNull()
    expect(row('done')?.textContent).toContain('Dry run')
    expect(row('done')?.textContent).toContain('Steps (1)')
    expect(screen.getByRole('list', { name: 'Runs' }).getAttribute('aria-live')).toBe('polite')
  })

  test('a run behind another on its lane reads waiting', async () => {
    const queue = createRunQueue()
    const first = gated('on', 'TV on', ['room'])
    const second = gated('key', 'Select', ['room'])
    setup(queue, first.task, second.task)
    press('TV on')
    press('Select')
    expect(row('waiting')?.textContent).toContain('Select')
    expect(row('waiting')?.textContent).toContain('Waiting for the command before it.')
    await first.resolve()
    expect(row('waiting')).toBeNull()
  })

  test('a failure shows the failing step text until dismissed', async () => {
    const queue = createRunQueue()
    const off = gated('off', 'TV off')
    setup(queue, off.task)
    press('TV off')
    await off.resolve({ error: 'box.wait: box did not wake' })
    expect(screen.getByRole('alert').textContent).toContain('box.wait: box did not wake')
    expect(screen.getByRole('alert').textContent).toContain('TV off: failed')
    press('Dismiss')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  test('a repeatable button stays pressable while its runs are open', () => {
    const queue = createRunQueue()
    const up = gated('up', 'Up')
    render(
      <RunButton queue={queue} task={up.task} repeatable>
        Up
      </RunButton>,
    )
    press('Up')
    press('Up')
    expect(queue.runs()).toHaveLength(2)
  })

  test('lanes narrows the list', () => {
    const queue = createRunQueue()
    queue.start(gated('a', 'Upstairs', ['up']).task)
    queue.start(gated('b', 'Downstairs', ['down']).task)
    render(<RunList queue={queue} lanes={['up']} />)
    expect(screen.getByRole('list').textContent).toContain('Upstairs')
    expect(screen.getByRole('list').textContent).not.toContain('Downstairs')
  })

  test('a done run leaves the list, a failed one stays', async () => {
    const queue = createRunQueue()
    const ok = gated('ok', 'Good')
    const bad = gated('bad', 'Bad')
    queue.start(ok.task)
    queue.start(bad.task)
    await ok.resolve()
    await bad.resolve({ error: 'no' })
    setSystemTime(Date.now() + 60_000)
    render(<RunList queue={queue} />)
    expect(row('done')).toBeNull()
    expect(screen.getByRole('alert').textContent).toContain('Bad: failed')
  })

  test('an idle list stops rendering, keeps an aged run gone and counts a later one', async () => {
    jest.useFakeTimers({ now: Date.parse('2026-11-11T12:00:00Z') })
    const queue = createRunQueue()
    const ok = gated('ok', 'Good')
    const bad = gated('bad', 'Bad')
    queue.start(ok.task)
    queue.start(bad.task)
    await ok.resolve()
    await bad.resolve({ error: 'no' })
    let renders = 0
    render(
      <Profiler id="list" onRender={() => (renders += 1)}>
        <RunList queue={queue} />
      </Profiler>,
    )
    const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms))
    wait(DONE_VISIBLE_MS + 1000)
    expect(row('done')).toBeNull()
    const settled = renders
    wait(60_000)
    expect(renders).toBe(settled)
    expect(row('done')).toBeNull()
    act(() => void queue.start(gated('next', 'Next').task))
    wait(3000)
    expect(row('running')?.textContent).toContain('3')
    expect(row('done')).toBeNull()
  })
})
