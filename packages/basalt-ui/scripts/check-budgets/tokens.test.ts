/** The G0 freeze (v3-freeze-g0): the tokens layer holds no peer, and a seeded import fails that row. */
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { raisedRows } from './raises'
import { rows, tokensPeers } from './areas/tokens'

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
