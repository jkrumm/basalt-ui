/**
 * The G1 freeze (v3-freeze-g1): the ceiling method, the seeded rows of the six layers, and the pins
 * that make a new value export of a G1 subpath fail `check-contract-frozen`.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { main, PINS_PATH } from '../check-contract-frozen'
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

describe('G1 pins', () => {
  const PINNED = [
    'src/ui/slots.ts',
    'scripts/export-surface/cards.json',
    'scripts/export-surface/charts.json',
    'scripts/export-surface/data.json',
    'scripts/export-surface/router.json',
    'scripts/export-surface/table.json',
  ].map((f) => `packages/basalt-ui/${f}`)

  const scratch = mkdtempSync(join(tmpdir(), 'g1-pins-'))
  afterAll(() => rmSync(scratch, { recursive: true, force: true }))

  function copyRoot(name: string): string {
    const root = join(scratch, name)
    const pins = JSON.parse(readFileSync(join(REPO_ROOT, PINS_PATH), 'utf8')) as Record<
      string,
      string
    >
    for (const file of Object.keys(pins)) {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      cpSync(join(REPO_ROOT, file), join(root, file))
    }
    mkdirSync(dirname(join(root, PINS_PATH)), { recursive: true })
    cpSync(join(REPO_ROOT, PINS_PATH), join(root, PINS_PATH))
    return root
  }

  test('every G1 value-export list and SLOTS is pinned, and the tree is frozen', () => {
    const pins = JSON.parse(readFileSync(join(PKG_ROOT, 'scripts/contract-pins.json'), 'utf8'))
    for (const file of PINNED) expect(pins).toHaveProperty([file])
    expect(pins).toHaveProperty(['packages/basalt-ui/src/table/contract.ts'])
    expect(main(['--base', 'HEAD', '--root', REPO_ROOT])).toBe(0)
  })

  test('a seeded value export added to a G1 subpath fails the gate', () => {
    for (const shard of PINNED.filter((f) => f.endsWith('.json'))) {
      const root = copyRoot(`offender-${shard.split('/').pop()}`)
      const file = join(root, shard)
      const names = JSON.parse(readFileSync(file, 'utf8')) as string[]
      writeFileSync(file, `${JSON.stringify([...names, 'seededOffender'], null, 2)}\n`)
      expect(main(['--base', 'HEAD', '--root', root])).toBe(1)
    }
  })
})
