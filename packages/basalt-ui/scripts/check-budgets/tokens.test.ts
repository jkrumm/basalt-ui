/**
 * The G0 freeze (v3-freeze-g0): the tokens layer holds no peer, and a seeded import fails that row.
 * And the palette derivation stays out of a bundle that reads only the raw hues or `BASALT`.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { raisedRows } from './raises'
import { rows, tokensPeers } from './areas/tokens'
import { bundleSource, reExportNamed } from './ui-bundle'

const scratch = mkdtempSync(join(tmpdir(), 'tokens-budget-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

describe('tokens area', () => {
  test('the peers ceiling is 0, whatever a raise file says', () => {
    expect(raisedRows(rows).find((r) => r.id === 'tokens-peers')?.ceiling).toBe(0)
  })

  test('a bare import in the tokens layer counts as a peer', () => {
    writeFileSync(join(scratch, 'seed.ts'), "import { x } from 'some-peer'\nexport const y = x\n")
    expect(tokensPeers([scratch], [])).toEqual(['some-peer'])
  })
})

describe('the palette derivation', () => {
  /** The token modules with code left in the bundle of one import from `basalt-ui/tokens`. */
  async function tokenModules(names: readonly string[]): Promise<string[]> {
    const { chunks } = await bundleSource(reExportNamed('tokens/index', names))
    return chunks
      .flatMap((chunk) => Object.entries(chunk.modules))
      .flatMap(([id, { renderedLength }]) => {
        const name = /\/src\/tokens\/([\w-]+)\.ts$/.exec(id)?.[1]
        return name !== undefined && renderedLength > 0 ? [name] : []
      })
      .toSorted()
  }

  test('an import of BP alone leaves it out', async () => {
    expect(await tokenModules(['BP'])).toEqual(['palette', 'ramps'])
  }, 60_000)

  test('BASALT and alpha bring their own module and nothing else', async () => {
    expect(await tokenModules(['BASALT', 'alpha'])).toEqual(['basalt'])
  }, 60_000)

  test('an import of the derived colors through the CSS builder still brings it', async () => {
    expect(await tokenModules(['buildPaletteCss'])).toContain('derive')
  }, 60_000)
})
