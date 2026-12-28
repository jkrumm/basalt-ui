import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { ejectedSource, readSeed, seedNames } from './seed'

const PKG = join(import.meta.dirname, '../../..')

describe('the ejected seeds', () => {
  test.each(seedNames(PKG))('%s imports no seam the exports map blocks', (name) => {
    const ejected = ejectedSource(readSeed(PKG, name)!.seed)
    expect(ejected).toHaveProperty('text')
    expect('text' in ejected ? ejected.text : '').not.toMatch(/['"]basalt-ui\/ui\/base-/)
  })
})
