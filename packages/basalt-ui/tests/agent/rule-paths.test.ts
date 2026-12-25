/**
 * The shipped rules' front-matter `paths:` (agent/rules). The literal list lives in the shipped files; `sync`
 * rewrites it per consumer through renderRulePaths, so these cases pin the literal and the rewrite together:
 * a rule reaches this repo's src roots and no marketing page, and every consumer root renders to its own one item.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { renderRulePaths } from '../../src/cli/project'

const RULES = resolve(import.meta.dir, '../../agent/rules')
const SCOPED = ['basalt-page', 'basalt-state', 'basalt-charts'] as const

/** The `  - '…'` items of a rule's front-matter `paths:` block, in file order. */
function pathItems(text: string): string[] {
  const front = /^---\n[\s\S]*?\n---\n/.exec(text)?.[0] ?? ''
  const block = /^paths:\n((?: {2}- .*\n)+)/m.exec(front)?.[1] ?? ''
  return block
    .split('\n')
    .filter((line) => line.startsWith('  - '))
    .map((line) => line.slice('  - '.length).replace(/^'(.*)'$/, '$1'))
}

describe('shipped rule paths: the literal list', () => {
  for (const name of SCOPED) {
    it(`${name}: names this repo's src roots and no marketing page`, () => {
      const items = pathItems(readFileSync(resolve(RULES, `${name}.md`), 'utf8'))
      expect(items.length).toBeGreaterThan(0)
      expect(items).toContain('packages/basalt-ui/src/**')
      expect(items).toContain('apps/playground/src/**')
      expect(items).not.toContain('**/src/**')
      const marketing = items.filter((item) => item.startsWith('apps/marketing'))
      expect(marketing).toEqual(name === 'basalt-charts' ? ['apps/marketing/src/islands/**'] : [])
    })
  }
})

describe('shipped rule paths: the consumer rewrite', () => {
  for (const name of SCOPED) {
    it(`${name}: renders one item per declared root, so a consumer's src is src/** alone`, () => {
      const rendered = renderRulePaths(readFileSync(resolve(RULES, `${name}.md`), 'utf8'), ['src'])
      expect(pathItems(rendered)).toEqual(['src/**'])
    })
  }
})
