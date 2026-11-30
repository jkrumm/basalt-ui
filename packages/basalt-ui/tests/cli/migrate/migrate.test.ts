/**
 * `basalt-ui migrate` (v3-mig-cli): rows selected by the app's import census, `--json`, `--check`.
 * Row fixtures are inline; the package dir and the app tree are built in temp dirs, so no consumer
 * repo and no shipped row is touched.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { run } from '../../../src/cli'
import { migrate } from '../../../src/cli/migrate'
import type { MigrateReport } from '../../../src/cli/migrate'
import { newerThan, satisfies } from '../../../src/cli/migrate/rows'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), 'basalt-migrate-'))
  dirs.push(d)
  return d
}

function tree(root: string, files: Record<string, unknown>): string {
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, typeof content === 'string' ? content : JSON.stringify(content))
  }
  return root
}

type Entry = Record<string, unknown>

/** A rows file; an entry that names no `since` is a 3.0.0 one. */
function rowsFile(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const dated = (items: Entry[]): Entry[] => items.map((item) => ({ since: '3.0.0', ...item }))
  const lists = ['rows', 'storage', 'urls', 'attrs', 'rules'] as const
  const file: Record<string, unknown> = { schema: 1, rows: [], ...extra }
  for (const key of lists) {
    if (key in file) file[key] = dated(file[key] as Entry[])
  }
  const tokens = extra['tokens'] as Record<string, Entry[]> | undefined
  if (tokens !== undefined) {
    file['tokens'] = Object.fromEntries(Object.entries(tokens).map(([k, v]) => [k, dated(v)]))
  }
  return file
}

const REMOVED = {
  id: 'ui-gone',
  kind: 'removed',
  from: 'basalt-ui#OldThing',
  to: 'basalt-ui/ui#NewThing',
  profiles: ['app', 'bridge'],
}
const OTHER = { id: 'ui-other', kind: 'renamed', from: 'basalt-ui#Other', to: 'basalt-ui#Next' }

function pkgWith(files: Record<string, unknown>): string {
  return tree(
    tmp(),
    Object.fromEntries(Object.entries(files).map(([k, v]) => [`migrations/${k}`, v])),
  )
}

function capture(fn: () => number): { code: number; out: string; err: string } {
  const log = console.log
  const error = console.error
  let out = ''
  let err = ''
  console.log = (...a: unknown[]) => {
    out += `${a.join(' ')}\n`
  }
  console.error = (...a: unknown[]) => {
    err += `${a.join(' ')}\n`
  }
  try {
    return { code: fn(), out, err }
  } finally {
    console.log = log
    console.error = error
  }
}

function json(app: string, pkg: string, flags: string[]): { code: number; report: MigrateReport } {
  const r = capture(() => migrate([...flags, '--json'], app, pkg))
  return { code: r.code, report: JSON.parse(r.out) as MigrateReport }
}

const FLAGS = ['--from', '2.29.0', '--profile', 'app']

describe('row selection by import census', () => {
  it('prints a row for an imported symbol and not for an unimported one', () => {
    const pkg = pkgWith({ 'areas/ui.json': rowsFile({ rows: [REMOVED, OTHER] }) })
    const app = tree(tmp(), { 'src/a.tsx': "import { OldThing, Fine } from 'basalt-ui'\n" })
    const { report } = json(app, pkg, FLAGS)
    expect(report.rows.map((r) => r.id)).toEqual(['ui-gone'])
    expect(report.rows[0]?.at).toEqual(['src/a.tsx:1'])
  })

  it('reads aliased, type-only, multi-line, namespace, dynamic and css imports', () => {
    const pkg = pkgWith({
      'areas/ui.json': rowsFile({
        rows: [
          { id: 'a', kind: 'removed', from: 'basalt-ui/x#A' },
          { id: 'b', kind: 'removed', from: 'basalt-ui/x#B' },
          { id: 'c', kind: 'removed', from: 'basalt-ui/x#C' },
          { id: 'd', kind: 'removed', from: 'basalt-ui/styles.css' },
          { id: 'e', kind: 'removed', from: 'basalt-ui/dyn' },
          { id: 'f', kind: 'removed', from: 'basalt-ui/x#default' },
        ],
      }),
    })
    const app = tree(tmp(), {
      'a.ts':
        "import { type A as Z,\n  B } from 'basalt-ui/x'\nimport * as NS from 'basalt-ui/x'\nNS.C()\n",
      'b.ts': "import Default from 'basalt-ui/x'\nconst m = await import('basalt-ui/dyn')\n",
      'c.css': '@import "basalt-ui/styles.css";\n',
      'd.ts': "import { Q } from 'basalt-ui-extras'\n",
    })
    const { report } = json(app, pkg, FLAGS)
    expect(report.rows.map((r) => r.id).toSorted()).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(report.unmapped).toEqual([])
  })

  it('does not scan node_modules, dist or non-source files', () => {
    const pkg = pkgWith({ 'areas/ui.json': rowsFile({ rows: [REMOVED] }) })
    const app = tree(tmp(), {
      'src/a.ts': 'export {}\n',
      'node_modules/p/i.ts': "import { OldThing } from 'basalt-ui'\n",
      'dist/i.ts': "import { OldThing } from 'basalt-ui'\n",
      'README.md': "import { OldThing } from 'basalt-ui'\n",
    })
    const { report } = json(app, pkg, FLAGS)
    expect(report.rows).toEqual([])
    expect(report.scanned).toBe(1)
  })

  it('filters rows by profile', () => {
    const pkg = pkgWith({ 'areas/ui.json': rowsFile({ rows: [REMOVED] }) })
    const app = tree(tmp(), { 'a.ts': "import { OldThing } from 'basalt-ui'\n" })
    expect(json(app, pkg, ['--from', '2.29.0', '--profile', 'tokens']).report.rows).toEqual([])
    expect(json(app, pkg, ['--from', '2.29.0', '--profile', 'bridge']).report.rows).toHaveLength(1)
  })

  it('prop rows print for an importing app; a non-basalt-ui `from` matches by text', () => {
    const pkg = pkgWith({
      'areas/c.json': rowsFile({
        rows: [
          { id: 'p', kind: 'removed-prop', from: 'basalt-ui/content#Markdown.className' },
          { id: 't', kind: 'renamed', from: '--basalt-old-token' },
          { id: 'u', kind: 'renamed', from: '--basalt-unused' },
        ],
      }),
    })
    const app = tree(tmp(), {
      'a.tsx': "import { Markdown } from 'basalt-ui/content'\n",
      's.css': '.x { color: var(--basalt-old-token) }\n',
    })
    expect(json(app, pkg, FLAGS).report.rows.map((r) => r.id)).toEqual(['p', 't'])
  })
})

describe('the 2.x libraries a row names', () => {
  const rows = [
    { id: 'm-text', kind: 'rewrite', from: '@mantine/core#Text' },
    { id: 'i-pack', kind: 'rewrite', from: '@tabler/icons-react' },
    { id: 'i-heart', kind: 'renamed', from: '@tabler/icons-react#IconHeart' },
    { id: 'i-x', kind: 'renamed', from: '@tabler/icons-react#IconX' },
  ]
  const app = (): string =>
    tree(tmp(), {
      'a.tsx':
        "import { Text } from '@mantine/core'\nimport { IconHeart, IconNoRow } from '@tabler/icons-react'\n",
    })

  it('prints a row for the imported name, and none for a name the app does not take', () => {
    const { report } = json(app(), pkgWith({ 'areas/ui.json': rowsFile({ rows }) }), FLAGS)
    expect(report.rows.map((r) => r.id)).toEqual(['m-text', 'i-pack', 'i-heart'])
    // Another library's name with no row is its own business.
    expect(report.unmapped).toEqual([])
  })

  it('prints an any-component row for every import, and an either-or row for either name', () => {
    const shared = [
      { id: 'any', kind: 'rewrite', from: '@mantine/core#*.data' },
      { id: 'any-either', kind: 'map', from: '@mantine/core#*.fullWidth | w' },
      { id: 'either', kind: 'rewrite', from: '@mantine/core#Button.size | ActionIcon.size' },
      { id: 'neither', kind: 'rewrite', from: '@mantine/core#Select.size | Chip.size' },
      { id: 'other-module', kind: 'map', from: '@mantine/dates#*.data' },
    ]
    const tree2 = tree(tmp(), { 'a.tsx': "import { ActionIcon, Text } from '@mantine/core'\n" })
    const { report } = json(tree2, pkgWith({ 'areas/ui.json': rowsFile({ rows: shared }) }), FLAGS)
    expect(report.rows.map((r) => r.id)).toEqual(['any', 'any-either', 'either'])
    expect(report.rows[2]?.at).toEqual(['a.tsx:1'])
  })

  it('never fails --check on them: their own types gate the port', () => {
    const pkg = pkgWith({ 'areas/ui.json': rowsFile({ rows }) })
    expect(capture(() => migrate([...FLAGS, '--check'], app(), pkg)).code).toBe(0)
  })
})

describe('unmapped', () => {
  it('lists an imported symbol with no row under unmapped in --json', () => {
    const pkg = pkgWith({ 'areas/ui.json': rowsFile({ rows: [REMOVED] }) })
    const app = tree(tmp(), {
      'a.tsx':
        "import { OldThing, Mystery } from 'basalt-ui'\nimport { Card } from 'basalt-ui/ui'\n",
    })
    const { report } = json(app, pkg, FLAGS)
    expect(report.unmapped.map((u) => u.symbol)).toEqual(['basalt-ui/ui#Card', 'basalt-ui#Mystery'])
    expect(report.unmapped[1]?.at).toEqual(['a.tsx:1'])
  })
})

describe('--check', () => {
  const pkg = () => pkgWith({ 'areas/ui.json': rowsFile({ rows: [REMOVED] }) })

  it('exits 0 on a clean tree', () => {
    const app = tree(tmp(), { 'a.tsx': "import { Fine } from 'basalt-ui'\n" })
    const r = capture(() => migrate([...FLAGS, '--check'], app, pkg()))
    expect(r.code).toBe(0)
  })

  it('exits 1 naming the symbol when a removed one is imported; without --check it exits 0', () => {
    const app = tree(tmp(), { 'a.tsx': "import { OldThing } from 'basalt-ui'\n" })
    const p = pkg()
    const bad = capture(() => migrate([...FLAGS, '--check'], app, p))
    expect(bad.code).toBe(1)
    expect(bad.out).toContain('basalt-ui#OldThing')
    expect(capture(() => migrate(FLAGS, app, p)).code).toBe(0)
  })

  it('a renamed or moved symbol still imported fails; a required-prop row does not', () => {
    const p = pkgWith({
      'areas/a.json': rowsFile({
        rows: [
          { id: 'r', kind: 'renamed', from: 'basalt-ui#R' },
          { id: 'q', kind: 'required-prop', from: 'basalt-ui#Q.x' },
        ],
      }),
    })
    const q = tree(tmp(), { 'a.ts': "import { Q } from 'basalt-ui'\n" })
    expect(capture(() => migrate([...FLAGS, '--check'], q, p)).code).toBe(0)
    const r = tree(tmp(), { 'a.ts': "import { R } from 'basalt-ui'\n" })
    expect(capture(() => migrate([...FLAGS, '--check'], r, p)).code).toBe(1)
  })

  it('a removed prop fails only where the importing file still writes it', () => {
    const p = pkgWith({
      'areas/a.json': rowsFile({
        rows: [{ id: 'cn', kind: 'removed-prop', from: 'basalt-ui#Md.className' }],
      }),
    })
    const used = tree(tmp(), {
      'a.tsx': 'import { Md } from \'basalt-ui\'\nconst x = <Md className="a" />\n',
    })
    const clean = tree(tmp(), { 'a.tsx': "import { Md } from 'basalt-ui'\nconst x = <Md />\n" })
    expect(capture(() => migrate([...FLAGS, '--check'], used, p)).code).toBe(1)
    expect(capture(() => migrate([...FLAGS, '--check'], clean, p)).code).toBe(0)
  })

  it('a removed prop is read inside the component tag, not anywhere in the file', () => {
    const p = pkgWith({
      'areas/a.json': rowsFile({
        rows: [{ id: 'cn', kind: 'removed-prop', from: 'basalt-ui#Md.className' }],
      }),
    })
    const other = tree(tmp(), {
      'a.tsx':
        "import { Md } from 'basalt-ui'\nconst x = <div className=\"a\"><Md /></div>\nconst y = { className: 'b' }\n",
    })
    expect(capture(() => migrate([...FLAGS, '--check'], other, p)).code).toBe(0)
    const aliased = tree(tmp(), {
      'a.tsx': 'import { Md as $Md } from \'basalt-ui\'\nconst x = <$Md\n  className="a"\n/>\n',
    })
    expect(capture(() => migrate([...FLAGS, '--check'], aliased, p)).code).toBe(1)
  })

  it('fails on a legacy scheme-attribute selector with no row at all', () => {
    const app = tree(tmp(), { 'a.css': ':root[data-mantine-color-scheme="dark"] { color: red }\n' })
    const r = capture(() => migrate([...FLAGS, '--check'], app, pkg()))
    expect(r.code).toBe(1)
    expect(r.out).toContain('data-mantine-color-scheme')
  })

  it('fails on a legacy-namespace storage or url key no row maps, passes one that a row maps', () => {
    const p = pkgWith({
      'areas/a.json': rowsFile({
        storage: [{ key: 'basalt-scheme-old', action: 'read-legacy', to: 'basalt:scheme' }],
      }),
    })
    const mapped = tree(tmp(), { 'a.ts': "localStorage.getItem('basalt-scheme-old')\n" })
    expect(capture(() => migrate([...FLAGS, '--check'], mapped, p)).code).toBe(0)
    const store = tree(tmp(), { 'a.ts': "localStorage.setItem('basalt-sidebar', '1')\n" })
    expect(capture(() => migrate([...FLAGS, '--check'], store, p)).code).toBe(1)
    const url = tree(tmp(), { 'a.ts': "const v = searchParams.get('basalt-range')\n" })
    const r = capture(() => migrate([...FLAGS, '--check', '--json'], url, p))
    expect(r.code).toBe(1)
    expect((JSON.parse(r.out) as MigrateReport).failures[0]?.reason).toBe('unknown-url-key')
    const own = tree(tmp(), { 'a.ts': "localStorage.getItem('my-app-key')\n" })
    expect(capture(() => migrate([...FLAGS, '--check'], own, p)).code).toBe(0)
  })
})

describe('--from selects by since', () => {
  const rename = (id: string, since: string, name: string) => ({
    id,
    since,
    kind: 'renamed-prop',
    from: `basalt-ui/ui#Card.${name}`,
    to: `${name}2`,
  })
  const pkg = () =>
    pkgWith({
      'areas/ui.json': rowsFile({
        rows: [
          rename('ga', '3.0.0', 'a'),
          rename('minor', '3.1.0', 'b'),
          rename('later', '3.10.0', 'c'),
          rename('unreleased', 'next', 'd'),
        ],
        tokens: {
          renamed: [
            { since: '3.0.0', from: '--basalt-old', to: '--basalt-new' },
            { since: '3.1.0', from: '--basalt-older', to: '--basalt-newer' },
          ],
          valueShifts: [],
        },
        attrs: [{ from: '[data-old]', to: '[data-new]' }],
        rules: [{ old: 'o', new: 'n', severity: 'error' }],
      }),
    })
  const app = () =>
    tree(tmp(), {
      'a.tsx': "import { Card } from 'basalt-ui/ui'\n",
      'a.css': '[data-old] { color: var(--basalt-old, var(--basalt-older)) }\n',
    })
  const ids = (from: string) =>
    json(app(), pkg(), ['--from', from, '--profile', 'app']).report.rows.map((r) => r.id)

  it('prints the rows newer than --from and no older one', () => {
    expect(ids('2.29.0')).toEqual(['ga', 'minor', 'later', 'unreleased'])
    expect(ids('3.0.0')).toEqual(['minor', 'later', 'unreleased'])
    expect(ids('3.1.0')).toEqual(['later', 'unreleased'])
    expect(ids('3.9.9')).toEqual(['later', 'unreleased'])
    expect(ids('3.10.0')).toEqual(['unreleased'])
  })

  it('selects every other list the same way and keeps since in --json', () => {
    const old = json(app(), pkg(), FLAGS).report
    expect(old.tokens.renamed.map((t) => t.since)).toEqual(['3.0.0', '3.1.0'])
    expect(old.attrs.map((a) => a.from)).toEqual(['[data-old'])
    expect(old.rules).toHaveLength(1)
    expect(old.rows[0]?.since).toBe('3.0.0')
    const minor = json(app(), pkg(), ['--from', '3.0.0', '--profile', 'app']).report
    expect(minor.tokens.renamed.map((t) => t.from)).toEqual(['--basalt-older'])
    expect(minor.attrs).toEqual([])
    expect(minor.rules).toEqual([])
  })

  it('still knows what older rows map: no unmapped symbol, no unknown key', () => {
    const p = pkgWith({
      'areas/a.json': rowsFile({
        rows: [{ id: 'old', kind: 'kept', from: 'basalt-ui#Kept', to: 'basalt-ui#Kept' }],
        storage: [{ key: 'basalt-legacy', action: 'read-legacy', to: 'basalt:scheme' }],
      }),
    })
    const a = tree(tmp(), {
      'a.ts': "import { Kept } from 'basalt-ui'\nlocalStorage.getItem('basalt-legacy')\n",
    })
    const { code, report } = json(a, p, ['--from', '3.0.0', '--profile', 'app', '--check'])
    expect(code).toBe(0)
    expect(report.rows).toEqual([])
    expect(report.storage).toEqual([])
    expect(report.sources).toEqual([])
    expect(report.unmapped).toEqual([])
    expect(report.unknownKeys).toEqual([])
  })

  it('a file out of range maps nothing either', () => {
    const p = pkgWith({
      'areas/legacy.json': rowsFile({
        from: '>=1.40 <2',
        rows: [{ id: 'floor', kind: 'removed', from: 'basalt-ui#A' }],
      }),
    })
    const a = tree(tmp(), { 'a.ts': "import { A } from 'basalt-ui'\n" })
    expect(json(a, p, FLAGS).report.unmapped.map((u) => u.symbol)).toEqual(['basalt-ui#A'])
  })

  it('a file with its own from range applies only inside it', () => {
    const p = pkgWith({
      'areas/legacy.json': rowsFile({
        from: '>=1.40 <2',
        rows: [{ id: 'floor', kind: 'removed', from: 'basalt-ui#A' }],
      }),
    })
    const a = tree(tmp(), { 'a.ts': "import { A } from 'basalt-ui'\n" })
    const from = (v: string) => json(a, p, ['--from', v, '--profile', 'app']).report.rows.length
    expect(from('1.40.3')).toBe(1)
    expect(from('2.29.0')).toBe(0)
  })

  it('newerThan counts a prerelease of the release as older; satisfies reads partial ranges', () => {
    expect(newerThan('3.0.0', '3.0.0-rc.1')).toBe(true)
    expect(newerThan('3.0.0', '3.0.0')).toBe(false)
    expect(satisfies('1.40.0', '>=1.40 <3')).toBe(true)
    expect(satisfies('1.39.9', '>=1.40 <3')).toBe(false)
    expect(satisfies('2.1.0', '2')).toBe(true)
    expect(satisfies('3.0.0', '<=2 || 3.0.0')).toBe(true)
  })

  it('a rows file with an entry that has no since is refused, naming the file', () => {
    const p = pkgWith({
      'areas/a.json': { schema: 1, rows: [{ id: 'x', kind: 'removed', from: 'basalt-ui#A' }] },
    })
    const r = capture(() => migrate(FLAGS, tree(tmp(), { 'a.ts': 'export {}\n' }), p))
    expect(r.code).toBe(1)
    expect(r.err).toContain('areas/a.json')
  })
})

describe('exit 1 on a bad invocation', () => {
  const pkg = () => pkgWith({ 'areas/ui.json': rowsFile({ rows: [REMOVED] }) })
  const app = () => tree(tmp(), { 'a.ts': 'export {}\n' })

  it('unknown flag', () => {
    const r = capture(() => migrate([...FLAGS, '--bogus'], app(), pkg()))
    expect(r.code).toBe(1)
    expect(r.err).toContain('--bogus')
  })

  it('missing --profile or --from, unknown profile, unparseable --from', () => {
    const [a, p] = [app(), pkg()]
    expect(capture(() => migrate(['--from', '2.29.0'], a, p)).code).toBe(1)
    expect(capture(() => migrate(['--profile', 'app'], a, p)).code).toBe(1)
    expect(capture(() => migrate(['--from', '2.29.0', '--profile', 'nope'], a, p)).code).toBe(1)
    for (const from of ['two', '2.29', 'v2.29.0', '']) {
      const r = capture(() => migrate(['--from', from, '--profile', 'app'], a, p))
      expect(r.code).toBe(1)
      expect(r.out).toBe('')
    }
  })

  it('a scan of 0 files', () => {
    const r = capture(() => migrate(FLAGS, tree(tmp(), { 'README.md': 'x' }), pkg()))
    expect(r.code).toBe(1)
    expect(r.err).toContain('0 files')
  })

  it('a rows file it cannot read names the file', () => {
    const r = capture(() => migrate(FLAGS, app(), pkgWith({ 'areas/bad.json': '{ nope' })))
    expect(r.code).toBe(1)
    expect(r.err).toContain('areas/bad.json')
  })
})

describe('dispatch', () => {
  it('run() routes migrate here, not to the "not implemented" stub', () => {
    const app = tree(tmp(), { 'a.ts': 'export {}\n' })
    const r = capture(
      () => run(['migrate', '--from', '2.29.0', '--profile', 'bridge', '--json'], app) as number,
    )
    expect(r.err).not.toContain('not implemented')
    expect(JSON.parse(r.out)).toMatchObject({ schema: 1, from: '2.29.0', profile: 'bridge' })
    expect(r.code).toBe(0)
  })

  it('run() migrate --bogus exits 1', () => {
    expect(capture(() => run(['migrate', '--bogus'], tmp()) as number).code).toBe(1)
  })
})
