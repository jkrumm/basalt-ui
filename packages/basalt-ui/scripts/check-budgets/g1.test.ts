/** The G1 budgets (v3-freeze-g1): the ceiling method and the seeded rows of the six layers. */
import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'

import { PKG_ROOT, REPO_ROOT, limitOf } from './lib'
import type { AreaModule } from './lib'
import { NEWEST_PEERS } from './peer-set'
import { raisedRows } from './raises'
import { bundleSource, seedCeiling, SRC } from './ui-bundle'

const AREAS = ['ui', 'cards', 'charts', 'data', 'router', 'table'] as const

describe('seedCeiling', () => {
  test.each([
    [298, 500],
    [10_000, 10_500],
    [23_177, 24_500],
    [76_190, 80_000],
    [76_191, 80_500],
  ])('%d B seeds %d', (measured, ceiling) => {
    expect(seedCeiling(measured)).toBe(ceiling)
  })
})

describe('bundle measurement', () => {
  test('one tree names its chunks the same from any directory', async () => {
    const source = `export const load = () => import('${join(SRC, 'core/cn-theme')}')`
    const chunkNames = async (cwd: string) => {
      process.chdir(cwd)
      const { chunks } = await bundleSource(source)
      return chunks.map((chunk) => chunk.fileName).toSorted()
    }
    const from = process.cwd()
    try {
      const fromPackage = await chunkNames(PKG_ROOT)
      expect(fromPackage.length).toBeGreaterThan(1)
      expect(await chunkNames(REPO_ROOT)).toEqual(fromPackage)
    } finally {
      process.chdir(from)
    }
  }, 60_000)
})

describe('G1 area files', () => {
  test.each(AREAS)('%s exports seeded byte or count rows', async (name) => {
    const area = (await import(`./areas/${name}`)) as AreaModule
    expect(area.rows.length).toBeGreaterThan(0)
    for (const row of area.rows) expect(row.ceiling).toBeGreaterThan(0)
  })

  const seeded =
    'a seeded byte row measures under its ceiling, within the 5 percent plus 0.5 KB rounding'
  test.skipIf(NEWEST_PEERS)(
    seeded,
    async () => {
      const { rows } = (await import('./areas/router')) as AreaModule
      const row = raisedRows(rows)[0]
      if (row === undefined) throw new Error('router area has no row')
      // `bun test` sets NODE_ENV=test, which Vite resolves as a development build of the bundled peers;
      // the gate measures a production one.
      const env = process.env.NODE_ENV
      process.env.NODE_ENV = 'production'
      let measured: Awaited<ReturnType<typeof row.measure>>
      try {
        measured = await row.measure({
          once: (_key, build) => build(),
        })
      } finally {
        process.env.NODE_ENV = env ?? 'test'
      }
      const value = typeof measured === 'number' ? measured : measured.value
      expect(value).toBeLessThanOrEqual(limitOf(row))
      expect(value).toBeGreaterThan((row.ceiling - 500) / 1.05)
    },
    60_000,
  )
})
