import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { ceilingMib, DEFAULT_CEILING_MIB } from './setup/memory-limit'

const root = join(import.meta.dir, '..')

/** Holds 8 MiB more every 10 ms and never yields; it gives up near 1.6 GiB, so a dead watch fails and does not run on. */
const RUNAWAY = `import { test } from 'bun:test'
test('never yields', () => {
  const held: Uint8Array[] = []
  while (held.length < 200) {
    held.push(new Uint8Array(8 * 1024 * 1024).fill(1))
    Bun.sleepSync(10)
  }
  throw new Error('the memory ceiling never fired')
}, 100)
`

describe('the memory ceiling of a test process', () => {
  test('kills a test that never yields, which its own timeout cannot', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'memory-ceiling-'))
    try {
      const file = join(dir, 'runaway.test.ts')
      writeFileSync(file, RUNAWAY)
      // the root bunfig's own preload, so a bunfig that drops the ceiling fails here
      const run = Bun.spawn([process.execPath, 'test', file], {
        cwd: root,
        env: { ...process.env, BASALT_TEST_MEM_CEILING_MIB: '600' },
        stdout: 'pipe',
        stderr: 'pipe',
      })
      const [output] = await Promise.all([new Response(run.stderr).text(), run.exited])
      expect(output).toContain('memory-ceiling: this bun test process holds')
      expect(output).toMatch(/memory-ceiling: command: .* test .*runaway\.test\.ts/)
      expect(output).not.toContain('never fired')
      expect(run.signalCode).toBe('SIGKILL')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 30_000)

  test('is the first preload of every bunfig the suites run under', () => {
    for (const file of [
      'bunfig.toml',
      'packages/basalt-ui/tests/layout/bunfig.toml',
      'packages/basalt-ui/tests/quality/matrix/bunfig.toml',
      'packages/basalt-ui/tests/quality/ssr/bunfig.toml',
    ]) {
      const config = Bun.TOML.parse(readFileSync(join(root, file), 'utf8')) as {
        test: { preload: string[] }
      }
      expect(config.test.preload[0]).toEndWith('tests/setup/memory-ceiling.ts')
    }
  })

  test('reads its ceiling from the environment, 0 switching it off', () => {
    expect(ceilingMib({})).toBe(DEFAULT_CEILING_MIB)
    expect(ceilingMib({ BASALT_TEST_MEM_CEILING_MIB: '8192' })).toBe(8192)
    expect(ceilingMib({ BASALT_TEST_MEM_CEILING_MIB: 'many' })).toBe(DEFAULT_CEILING_MIB)
    expect(ceilingMib({ BASALT_TEST_MEM_CEILING_MIB: '0' })).toBeNull()
  })
})
