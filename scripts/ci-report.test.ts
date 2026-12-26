import { describe, expect, test } from 'bun:test'

import {
  failedJobs,
  firstError,
  firstFailingTest,
  fullRunHead,
  lastGreenHead,
  provesAsMuch,
  render,
} from './ci-report'

describe('firstFailingTest', () => {
  test('is the first (fail) line without its timing', () => {
    const log = [
      '(pass) a > one [1.00ms]',
      '(fail) button > hover cell [12.50ms]',
      '(fail) other [1ms]',
    ].join('\n')
    expect(firstFailingTest(log)).toBe('button > hover cell')
  })
  test('is null when nothing failed', () => {
    expect(firstFailingTest('(pass) a [1ms]\n 5 pass')).toBeNull()
  })
})

describe('firstError', () => {
  test('finds an error: line or a ##[error] line, without the timestamp', () => {
    expect(firstError('x\n2026-11-29T10:00:00.1Z error: Cannot find module "x"\ny')).toBe(
      'error: Cannot find module "x"',
    )
    expect(firstError('2026-11-29T10:00:00.1Z ##[error]Process completed with exit code 1.')).toBe(
      '##[error]Process completed with exit code 1.',
    )
  })
  test('is null on a clean log', () => {
    expect(firstError('all good')).toBeNull()
  })
})

describe('failedJobs', () => {
  test('lists the failed jobs with their failed steps', () => {
    const jobs = [
      { id: 1, name: 'checks', conclusion: 'success', steps: [] },
      {
        id: 2,
        name: 'layout (2/4)',
        conclusion: 'failure',
        steps: [
          { name: 'Setup', conclusion: 'success' },
          { name: 'Layout tests', conclusion: 'failure' },
        ],
      },
      { id: 3, name: 'ci', conclusion: 'skipped', steps: [] },
    ]
    expect(failedJobs(jobs)).toEqual([{ name: 'layout (2/4)', steps: ['Layout tests'] }])
  })
})

describe('render', () => {
  const base = {
    runUrl: 'u',
    sha: 'abcdef0123456789',
    failed: [{ name: 'layout (2/4)', steps: ['Layout tests'] }],
    first: { job: 'layout-shard-2', text: 'button > hover' },
    lastGreen: '1234567890abcdef',
    commits: ['aaaaaaa jkrumm fix: x'],
  }
  test('names the first failure, the failed jobs and the commits since the last green run', () => {
    const text = render(base)
    expect(text).toContain('**First failure:** `button > hover` (layout-shard-2)')
    expect(text).toContain('- layout (2/4): Layout tests')
    expect(text).toContain('since the last green full run (12345678)')
    expect(text).toContain('- aaaaaaa jkrumm fix: x')
  })
  test('says so when there is no failing line, no green run or no new commit', () => {
    expect(render({ ...base, first: null })).toContain('no failing test line found')
    expect(render({ ...base, lastGreen: null, commits: [] })).toContain('no green full run found')
    expect(render({ ...base, commits: [] })).toContain('the same head ran green before')
  })
})

describe('provesAsMuch', () => {
  test('a red full run is held to the last green full run, never to a push', () => {
    expect(provesAsMuch('schedule', 'workflow_dispatch')).toBe(true)
    expect(provesAsMuch('workflow_dispatch', 'schedule')).toBe(true)
    expect(provesAsMuch('schedule', 'push')).toBe(false)
  })
  test("a red push is held to any green run of master, never to a pull request's", () => {
    for (const green of ['push', 'schedule', 'workflow_dispatch'])
      expect(provesAsMuch('push', green)).toBe(true)
    expect(provesAsMuch('push', 'pull_request')).toBe(false)
  })
})

describe('fullRunHead', () => {
  const sha = 'a'.repeat(40)
  test('a push run proved its head', () => {
    expect(fullRunHead({ event: 'push', headSha: sha, displayTitle: 'fix: x' })).toBe(sha)
  })
  test('a dispatch proved the sha its title names, not the tip it ran on', () => {
    const tip = 'b'.repeat(40)
    expect(
      fullRunHead({
        event: 'workflow_dispatch',
        headSha: tip,
        displayTitle: `CI full run of ${sha}`,
      }),
    ).toBe(sha)
  })
  test('a dispatch without a named sha falls back to its head', () => {
    expect(fullRunHead({ event: 'workflow_dispatch', headSha: sha, displayTitle: 'CI' })).toBe(sha)
  })
})

describe('lastGreenHead', () => {
  test('takes the newest green run of an ancestor, never of a newer commit', () => {
    const run = (headSha: string, databaseId: number) => ({
      headSha,
      databaseId,
      event: 'push',
      displayTitle: 'fix: x',
    })
    const ports = {
      isAncestor: (ancestor: string) => ancestor === 'older',
      ranLess: (id: number) => id === 5,
    }
    const red = { sha: 'red', event: 'push', runId: '3' }
    expect(lastGreenHead([run('newer', 4), run('older', 2)], red, ports)).toBe('older')
    expect(lastGreenHead([run('newer', 4)], red, ports)).toBeNull()
    // a release commit's green, or one that stood on a proof
    expect(lastGreenHead([run('older', 5)], red, ports)).toBeNull()
  })
})
