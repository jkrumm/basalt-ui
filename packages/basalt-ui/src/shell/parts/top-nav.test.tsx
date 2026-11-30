import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { createNavRuntimeDouble } from '../core/nav-runtime'
import type { NavRuntime } from '../core/nav-runtime'
import { TopNav } from './top-nav'
import { item, navOf, renderInRouter, section } from './rail-test-kit'

afterEach(cleanup)

describe('the attention assertion', () => {
  test('a mounted top nav with two attention badges lit warns exactly once', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const nav = navOf(section('main', [item('finance', 'Finance'), item('jobs', 'Jobs')]))
      const runtime = createNavRuntimeDouble(nav, 'finance') as NavRuntime
      await renderInRouter(
        <TopNav
          runtime={runtime}
          badges={{
            finance: { count: 3, attention: true },
            jobs: { dot: true, attention: true },
          }}
        />,
      )
      const messages = warn.mock.calls.map(String)
      expect(messages).toHaveLength(1)
      expect(messages[0]).toContain('"finance", "jobs"')
    } finally {
      warn.mockRestore()
    }
  })
})
