import { afterAll, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { run, signalFor } from './shown'
import type { Options, Signal } from './shown'

const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 26)
const CONSUMERS = 'packages/basalt-ui/scripts/consumers.json'

const root = mkdtempSync(join(tmpdir(), 'shown-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

function put(path: string, text: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}

function git(args: string[], daysAgo = 0): void {
  const date = new Date(NOW - daysAgo * DAY).toISOString()
  const out = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
    cwd: root,
    env: { ...process.env, GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date },
    encoding: 'utf8',
  })
  if (out.status !== 0) throw new Error(out.stderr)
}

/** A release `daysAgo` whose consumers.json names these parts. */
function release(tag: string, daysAgo: number, parts: string[]): void {
  put(CONSUMERS, JSON.stringify(Object.fromEntries(parts.map((part) => [part, 'app']))))
  git(['add', '-A'])
  git(['commit', '-qm', tag, '--allow-empty'], daysAgo)
  git(['tag', '-a', tag, '-m', tag], daysAgo)
}

put('packages/basalt-ui/package.json', JSON.stringify({ exports: {} }))
put(
  'apps/playground/src/routes/kit/cells.tsx',
  "import { Helped } from '../../demo/helper'\nexport const Page = Helped\n",
)
put(
  'apps/playground/src/demo/helper.tsx',
  "import { Drawn as Helped, type Typed } from 'basalt-ui'\nexport { Helped }\n",
)
put(
  'apps/playground/src/routes/ref/mail.tsx',
  "import { Block } from '../../../../../packages/basalt-ui/blocks/mail/Mail'\nexport const Page = Block\n",
)
put(
  'packages/basalt-ui/blocks/mail/Mail.tsx',
  "import { InBlock } from 'basalt-ui'\nexport const Block = InBlock\n",
)
put(
  'apps/playground/src/routes/__root.tsx',
  "import { InLayout } from 'basalt-ui'\nexport const Root = InLayout\n",
)
put('apps/playground/src/routes/cards.tsx', "import { FixtureOnly } from 'basalt-ui'\n")
put(
  'apps/marketing/src/pages/index.astro',
  "---\nimport { OnSite, Drawn } from 'basalt-ui/static'\nimport SiteSearch from 'basalt-ui/astro/SiteSearch.astro'\n---\n",
)
put(
  'apps/marketing/src/pages/lab/index.astro',
  "---\nimport { LabOnly } from 'basalt-ui/static'\n---\n",
)

git(['init', '-q'])
release('v1.0.0', 40, ['Old'])
release('v1.1.0', 10, ['Old', 'Drawn', 'FixtureOnly', 'useHook', 'SIZE_CLASSES'])
release('v1.2.0', 3, ['Old', 'Drawn', 'FixtureOnly', 'useHook', 'SIZE_CLASSES', 'Fresh'])

function read(options: Partial<Options>): { lines: string[]; signals: Signal[] } {
  const lines: string[] = []
  const signals: Signal[] = []
  run({
    root,
    now: NOW,
    print: (line) => lines.push(line),
    send: (signal) => signals.push(signal),
    ...options,
  })
  return { lines, signals }
}

const line = (part: string): string[] => read({ part }).lines

describe('the page of a part', () => {
  it('is the route that imports it through a helper file, a demo page before a site page', () => {
    expect(line('Drawn')).toEqual(['Drawn: /demo/kit/cells'])
    expect(line('OnSite')).toEqual(['OnSite: /'])
    expect(line('SiteSearch')).toEqual(['SiteSearch: /'])
  })

  it('counts a shipped block a page reaches, and the demo root layout for a demo page', () => {
    expect(line('InBlock')).toEqual(['InBlock: /demo/ref/mail'])
    expect(line('InLayout')).toEqual(['InLayout: /demo/kit/cells'])
  })

  it('is none for a type, a test fixture or the lab', () => {
    for (const part of ['Typed', 'FixtureOnly', 'LabOnly', 'NoSuchPart'])
      expect(line(part)).toEqual([`${part}: no page`])
  })
})

describe('the signal', () => {
  it('keeps the title inside what intake takes and lists every part in the text', () => {
    const parts = Array.from({ length: 80 }, (_, i) => `LongPartName${i}`)
    const { title, text } = signalFor(parts)
    expect(title.length).toBeLessThanOrEqual(512)
    expect(title).toMatch(/ and \d+ more$/)
    expect(text).toContain('LongPartName79')
  })
})

describe('the read at a release', () => {
  it('reads the parts between 7 and 30 days old, not one 3 days old, and files those with no page', () => {
    const { lines, signals } = read({ file: true })
    expect(lines).toEqual(['Drawn: /demo/kit/cells', 'FixtureOnly: no page'])
    expect(signals.map((signal) => signal.title)).toEqual(['Show on a public page: FixtureOnly'])
    for (const key of ['why: ', 'what: ', 'change: ', 'acceptance: '])
      expect(signals[0]?.text).toContain(key)
  })

  it('files nothing when every part has a page, or on a dry run', () => {
    expect(read({ file: true, dryRun: true }).signals).toEqual([])
    put('apps/playground/src/routes/table.tsx', "import { FixtureOnly } from 'basalt-ui'\n")
    const { lines, signals } = read({ file: true })
    rmSync(join(root, 'apps/playground/src/routes/table.tsx'))
    expect(lines).toContain('FixtureOnly: /demo/table')
    expect(signals).toEqual([])
  })
})
