import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { DOCS_DIR, parseFrontmatter } from './gen-parts'

const LINES = ['use when', 'never when', 'instead'] as const

/** Every doc with frontmatter, by its `name:`. A file without frontmatter is a guide, not a part. */
const docs = readdirSync(DOCS_DIR)
  .filter((file) => file.endsWith('.md'))
  .toSorted()
  .map((file) => ({ file, front: parseFrontmatter(readFileSync(join(DOCS_DIR, file), 'utf8')) }))
  .filter((doc) => doc.front.has('name'))

const insteadOf = (line: string): string[] =>
  line
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((name) => name.trim().replace(/^'|'$/g, ''))
    .filter((name) => name !== '')

describe('every part doc says which part', () => {
  const names = new Set(docs.map((doc) => doc.front.get('name')))

  test('each of the three lines is on every part doc', () => {
    expect(docs.length).toBeGreaterThan(200)
    for (const line of LINES) {
      const missing = docs.filter((doc) => (doc.front.get(line) ?? '') === '').map((d) => d.file)
      expect({ line, missing }).toEqual({ line, missing: [] })
    }
  })

  test('every instead names another doc', () => {
    const broken = docs.flatMap((doc) => {
      const own = doc.front.get('name')
      const targets = insteadOf(doc.front.get('instead') ?? '')
      if (targets.length === 0) return [`${doc.file}: instead names nothing`]
      return targets
        .filter((target) => target === own || !names.has(target))
        .map((target) => `${doc.file}: instead ${target} is no other doc`)
    })
    expect(broken).toEqual([])
  })
})
