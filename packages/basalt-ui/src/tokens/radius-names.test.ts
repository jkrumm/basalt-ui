/**
 * No shipped source (TS, TSX, MDX, CSS) names `rounded-xs`: the 3.x theme has no xs radius, so the class writes no rule where
 * the bridge sheet is not loaded (core marks). The bridge maps it to the chip radius; a core part names the
 * chip radius itself. Tests and the bridge drift guard are not shipped source and stay out of the scan.
 */
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = join(import.meta.dirname, '..')

const shipped = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.(tsx?|css|mdx)$/.test(name) && !/\.test\.tsx?$/.test(name))
  .map((name) => join(SRC, name))

describe('radius names', () => {
  test('no shipped source names rounded-xs', () => {
    const offenders = shipped
      .filter((path) => /\brounded-xs\b/.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path))
    expect(offenders).toEqual([])
  })
})
