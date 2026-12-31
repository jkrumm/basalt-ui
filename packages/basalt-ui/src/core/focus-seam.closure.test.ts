/**
 * A part that only joins a focus (`Meter`) reaches no focus store: the bundler places whole modules,
 * so one static import would put `createFocusStore` in an app's first load for a lazy
 * `useChartFocus`. The control imports the hook and must find it, or green proves nothing.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { bundleApp } from '../../scripts/check-budgets/provider-v3'

const STORE = /(?:^|\/)core\/(?:focus-store|focus-handle)\./

const scratch = mkdtempSync(join(tmpdir(), 'focus-closure-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

async function hits(name: string, from: string): Promise<string[]> {
  const entry = join(scratch, `${name}.ts`)
  writeFileSync(entry, `export { ${name} } from ${JSON.stringify(join(import.meta.dir, from))}`)
  const { graph } = await bundleApp(entry)
  return graph.filter((id) => STORE.test(id.replaceAll('\\', '/')))
}

describe('focus closure', () => {
  test('Meter reaches no focus store', async () => {
    expect(await hits('Meter', '../ui/meter')).toEqual([])
  }, 60_000)

  test('control: useChartFocus is found', async () => {
    expect((await hits('useChartFocus', '../charts/focus')).length).toBeGreaterThan(0)
  }, 60_000)
})
