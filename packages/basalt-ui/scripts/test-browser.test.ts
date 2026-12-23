import { describe, expect, test } from 'bun:test'
import { browserRuns } from './test-browser.ts'

const files = [
  '/repo/tests/browser/ui-bar.browser.test.ts',
  '/repo/tests/browser/kit-c14-row.browser.test.ts',
]

describe('browser tier runs', () => {
  test('a whole run is sharded, flags on every shard', () => {
    expect(browserRuns(['--bail', '1'], files, 2)).toEqual([
      ['--bail', '1', '--shard=1/2'],
      ['--bail', '1', '--shard=2/2'],
    ])
  })

  test("a caller's shard, a file filter or one shard runs once", () => {
    for (const args of [['--shard=1/4'], ['ui-bar'], ['./tests/browser/ui-bar.browser.test.ts:12']])
      expect(browserRuns(args, files, 6)).toEqual([args])
    expect(browserRuns([], files, 1)).toEqual([[]])
  })
})
