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
import { buildReport, migrate } from '../../../src/cli/migrate'
import type { MigrateReport } from '../../../src/cli/migrate'
import { takeCensus } from '../../../src/cli/migrate/census'
import { loadMigrationFiles, newerThan, parseFrom, satisfies } from '../../../src/cli/migrate/rows'
import { SLOTS } from '../../../src/ui/slots'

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

  it('records non-ASCII default, named, namespace and member names whole', () => {
    const app = tree(tmp(), {
      'a.ts':
        "import Café from 'basalt-ui/x'\nimport { A as Señal } from 'basalt-ui/y'\nimport * as Ünit from 'basalt-ui/z'\nÜnit.Größe()\n",
    })
    const { importers } = takeCensus(app)
    expect(Object.fromEntries([...importers].map(([k, v]) => [k, v.get('a.ts')]))).toEqual({
      'basalt-ui/x#default': 'Café',
      'basalt-ui/y#A': 'Señal',
      'basalt-ui/z#Größe': 'Ünit',
    })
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

  it('prints an any-component row for every import, and a prop row for its own component', () => {
    const shared = [
      { id: 'any', kind: 'rewrite', from: '@mantine/core#*.data' },
      { id: 'taken', kind: 'rewrite', from: '@mantine/core#ActionIcon.size' },
      { id: 'not-taken', kind: 'rewrite', from: '@mantine/core#Select.size' },
      { id: 'other-module', kind: 'map', from: '@mantine/dates#*.data' },
    ]
    const tree2 = tree(tmp(), { 'a.tsx': "import { ActionIcon, Text } from '@mantine/core'\n" })
    const { report } = json(tree2, pkgWith({ 'areas/ui.json': rowsFile({ rows: shared }) }), FLAGS)
    expect(report.rows.map((r) => r.id)).toEqual(['any', 'taken'])
    expect(report.rows[1]?.at).toEqual(['a.tsx:1'])
  })

  it('never fails --check on them: their own types gate the port', () => {
    const pkg = pkgWith({ 'areas/ui.json': rowsFile({ rows }) })
    expect(capture(() => migrate([...FLAGS, '--check'], app(), pkg)).code).toBe(0)
  })
})

describe('every from form selects its row', () => {
  const shipped = join(import.meta.dir, '..', '..', '..')
  const ids = (files: Record<string, unknown>, profile = 'app') =>
    json(tree(tmp(), { 'a.ts': 'export {}\n', ...files }), shipped, [
      '--from',
      '2.29.0',
      '--profile',
      profile,
    ]).report.rows.map((r) => r.id)

  it('an app importing one symbol of what was a list gets that symbol’s shipped row alone', () => {
    const got = ids({ 'a.ts': "import type { ConnectionView } from 'basalt-ui/core/ports'\n" })
    expect(got).toContain('data-live-views-ConnectionView')
    expect(got).not.toContain('data-live-views')
    expect(got).not.toContain('data-live-views-FreshnessView')
  })

  it('a peer row shows for an app that declares the peer, in any dependency field', () => {
    const declared = ids({ 'package.json': { devDependencies: { vite: '^7.0.0' } } })
    expect(declared).toContain('peer-vite-8')
    expect(declared).not.toContain('peer-oxlint-pin')
    const oxlint = ids({ 'package.json': { dependencies: { oxlint: '1.93.0' } } })
    expect(oxlint).toContain('peer-oxlint-pin')
    expect(oxlint).toContain('lint-preset-react-rules')
    expect(ids({ 'package.json': { scripts: { dev: 'vite' } } })).not.toContain('peer-vite-8')
  })

  it('a peer row points at the dependency entry, not at a script of the same name', () => {
    const app = tree(tmp(), {
      'a.ts': 'export {}\n',
      'package.json': '{\n"scripts": { "vite": "vite" },\n"devDependencies": {\n"vite": "^7" } }\n',
    })
    const row = json(app, shipped, FLAGS).report.rows.find((r) => r.id === 'peer-vite-8')
    expect(row?.at).toEqual(['package.json:4'])
  })

  it('a command row matches a script that runs it, other flags in between', () => {
    const got = ids(
      {
        'package.json': {
          scripts: {
            theme: 'basalt-ui check-theme',
            css: 'basalt-ui tokens:css --out a.css --only=radius',
          },
        },
      },
      'tokens',
    )
    expect(got).toContain('cli-check-theme')
    expect(got).toContain('tok-flag-only')
    expect(got).not.toContain('tok-flag-light-class')
    expect(got).not.toContain('cli-guard-hook')
    const chained = ids({
      'package.json': { scripts: { up: 'basalt-ui doctor && basalt-ui migrate --from 3.0.0' } },
    })
    expect(chained).not.toContain('cli-doctor-from')
    const hook = ids({
      '.claude/settings.json': '{ "command": "bunx basalt-ui guard-hook" }\n',
    })
    expect(hook).toContain('cli-guard-hook')
  })

  it('a selector on the old card glyph slot fails --check and names the new one', () => {
    const app = tree(tmp(), { 'a.css': '[data-slot="card-info"] { opacity: 0 }\n' })
    const { code, report } = json(app, shipped, [...FLAGS, '--check'])
    expect(report.attrs.map((a) => [a.from, a.to])).toEqual([
      ['data-slot="card-info"', 'data-slot="info-hint"'],
    ])
    expect(report.failures.map((f) => f.reason)).toEqual(['legacy-selector'])
    expect(code).toBe(1)
  })

  it('a preset row matches the config that extends it, and fails --check', () => {
    const app = tree(tmp(), {
      'a.ts': 'export {}\n',
      '.oxlintrc.json': { extends: ['./node_modules/basalt-ui/configs/oxlint.json'] },
    })
    const { code, report } = json(app, shipped, [...FLAGS, '--check'])
    expect(report.rows.map((r) => r.id)).toEqual(['lint-preset-oxlint'])
    expect(report.scanned).toBe(1)
    expect(code).toBe(1)
  })

  it('a row for another package matches its import and never fails --check', () => {
    const app = tree(tmp(), { 'a.tsx': "import { Text } from '@mantine/core'\n" })
    const { code, report } = json(app, shipped, [...FLAGS, '--check'])
    const got = report.rows.map((r) => r.id)
    expect(got).toContain('mantine-Text')
    expect(got).not.toContain('mantine-Stack')
    expect(report.unmapped).toEqual([])
    expect(code).toBe(0)
  })

  it('a glob row maps every module it names; a trailing * on a word is a prefix', () => {
    const app = tree(tmp(), {
      'a.ts': "import { cn } from 'basalt-ui/core/cn'\nlocalStorage.getItem('argo:timer')\n",
    })
    const { report } = json(app, shipped, FLAGS)
    const got = report.rows.map((r) => r.id)
    expect(got).toContain('state-core-explicit-list')
    expect(got).toContain('st-argo-raw-keys')
    expect(report.unmapped).toEqual([])
  })
})

describe('a file: row (a shadcn copy)', () => {
  const rows = rowsFile({
    rows: [
      {
        id: 'shadcn-button',
        kind: 'replace',
        from: 'file:components/ui/button.tsx',
        to: 'basalt-ui/ui/button',
      },
    ],
  })
  const report = (files: Record<string, string>): MigrateReport =>
    buildReport(
      // Newer than the row's `since`: a copy in the tree is there whatever the version.
      { from: '9.0.0', profile: 'app' },
      tree(tmp(), files),
      pkgWith({ 'areas/ui.json': rows }),
    )

  it('names the copy and every file importing it, relative or aliased', () => {
    const [row] = report({
      'src/components/ui/button.tsx': 'export const Button = () => null\n',
      'src/components/ui/dialog.tsx': "import { Button } from './button'\n",
      'src/pages/home.tsx': "\nimport { Button } from '@/components/ui/button'\n",
      'src/pages/own.tsx': "import { Button } from 'basalt-ui/ui/button'\n",
    }).rows
    expect(row?.at).toEqual([
      'src/components/ui/button.tsx:1',
      'src/components/ui/dialog.tsx:1',
      'src/pages/home.tsx:2',
    ])
  })

  it('does not match an ejected file, another file name or an import of the package', () => {
    expect(
      report({
        'src/components/ui/button.tsx': '// basalt:ejected button@3.0.0 dense rows\n',
        'src/components/ui/icon-button.tsx': 'export const IconButton = () => null\n',
        'src/pages/home.tsx': "import { Button } from 'basalt-ui/ui/button'\n",
      }).rows,
    ).toEqual([])
  })

  it('every shipped file: row names a primitive that ships', () => {
    const shipped = loadMigrationFiles(join(import.meta.dir, '../../..'))
      .flatMap((f) => f.rows)
      .filter((r) => parseFrom(r.from)?.form === 'file')
    expect(shipped.length).toBeGreaterThan(0)
    for (const row of shipped) {
      expect(Object.keys(SLOTS)).toContain((row.to ?? '').replace('basalt-ui/ui/', ''))
    }
  })
})

describe('parseFrom', () => {
  it('reads each form', () => {
    expect(parseFrom('basalt-ui/cards#MailList.actions[].onClick')).toEqual({
      form: 'import',
      module: 'basalt-ui/cards',
      symbol: 'MailList',
      member: 'actions[].onClick',
    })
    expect(parseFrom('basalt-ui/ui/*.guard')).toMatchObject({ form: 'import' })
    expect(parseFrom('@mantine/core#*.data')).toMatchObject({ symbol: '*', member: 'data' })
    expect(parseFrom('basalt-ui lint --raise waivers')).toEqual({
      form: 'command',
      verb: 'lint',
      words: ['--raise', 'waivers'],
    })
    expect(parseFrom('peer:@tanstack/react-router')).toEqual({
      form: 'peer',
      name: '@tanstack/react-router',
    })
    expect(parseFrom('--app-shell-*')).toEqual({ form: 'text', needle: '--app-shell-*' })
  })

  it.each([
    'basalt-ui/core/ports#Delta, Status, Tone',
    'basalt-ui/core/ports#Delta,Status',
    'basalt-ui/charts#ChartCard (self-closed)',
    'basalt-ui/table meta.priority',
    'basalt-ui#SeriesKey and the series slot',
    'basalt-ui/ui/<name>.guard',
    'basalt-ui doctor --from <x.y.z>',
    'basalt-ui#A | B',
    'the peer range vite ^8',
    'peer:vite ^8',
    'PageTitle, toggleSidebar()',
    '--app-*-width',
    '*',
  ])('refuses %s', (from) => {
    expect(parseFrom(from)).toBeNull()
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

  it('a removed prop is read behind an arrow, a comparison, a type argument and as a bare boolean', () => {
    const p = pkgWith({
      'areas/a.json': rowsFile({
        rows: [{ id: 'cn', kind: 'removed-prop', from: 'basalt-ui#Md.dense' }],
      }),
    })
    const check = (jsx: string): number => {
      const app = tree(tmp(), { 'a.tsx': `import { Md } from 'basalt-ui'\nconst x = ${jsx}\n` })
      return capture(() => migrate([...FLAGS, '--check'], app, p)).code
    }
    expect(check('<Md onClick={() => x} dense="a" />')).toBe(1)
    expect(check('<Md on={a > 1 ? "}" : `>`} dense={1} />')).toBe(1)
    expect(check('<Md<Row, () => void> dense={1} />')).toBe(1)
    expect(check('<Md dense />')).toBe(1)
    expect(check("<Md\n  // the row's own\n  dense\n>x</Md>")).toBe(1)
    expect(check("<Md title={<b>don't</b>} dense />")).toBe(1)
    expect(check('<Md label="dense" data-dense on={dense} icon={<i dense />} />')).toBe(0)
    expect(check('<Md /><p>dense</p>')).toBe(0)
    expect(check('<Md denseñ="a" />')).toBe(0)
  })

  it('prints one line per rules and urls entry', () => {
    const p = pkgWith({
      'areas/a.json': rowsFile({
        rules: [{ since: '3.0.0', old: 'basalt/old-rule', new: 'basalt/new-rule' }],
        urls: [{ since: '3.0.0', store: 'search-range' }],
      }),
    })
    const app = tree(tmp(), { 'a.ts': 'export {}\n' })
    const r = capture(() => migrate(FLAGS, app, p))
    expect(r.out).toContain('rule basalt/old-rule -> basalt/new-rule')
    expect(r.out).toContain('url search-range')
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

describe('the shipped rows name what an app imports', () => {
  it('the renamed disclosure slots and open state are found in app code', () => {
    const app = tree(tmp(), {
      'a.tsx': "import { TabsTrigger } from 'basalt-ui/ui/tabs'\n",
      'd.tsx': "import { Section } from 'basalt-ui/page'\n",
      'b.css': '[data-panel-open] .chevron { rotate: 180deg }\n',
      'a.css': '[data-slot="tabs-content"] { color: red }\n',
    })
    const got = buildReport(
      { from: '3.67.1', profile: 'app' },
      app,
      join(import.meta.dir, '../../..'),
    )
    expect(got.attrs.map((a) => a.from)).toEqual(
      expect.arrayContaining(['[data-slot="tabs-content"', 'data-panel-open']),
    )
    expect(got.rows.map((r) => r.id)).toContain('ui-tabs-selected-state')
  })

  const PKG_ROOT = join(import.meta.dir, '../../..')
  const report = (files: Record<string, string>): MigrateReport =>
    buildReport({ from: '2.29.0', profile: 'app' }, tree(tmp(), files), PKG_ROOT)

  it('an app importing BasaltProvider from basalt-ui passes --check', () => {
    const app = tree(tmp(), {
      'a.tsx':
        "import { BasaltProvider } from 'basalt-ui'\nconst x = <BasaltProvider>y</BasaltProvider>\n",
    })
    const flags = ['--from', '2.29.0', '--profile', 'app', '--check']
    expect(capture(() => migrate(flags, app, PKG_ROOT)).code).toBe(0)
  })

  it('meter-zones is selected for an app importing Meter from basalt-ui/ui/meter', () => {
    const rows = report({ 'a.tsx': "import { Meter } from 'basalt-ui/ui/meter'\n" }).rows
    expect(rows.map((r) => r.id)).toContain('meter-zones')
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

describe('a mixed workspace', () => {
  const SITE_PEER = { id: 'peer-site', kind: 'manual', from: 'peer:astro', profiles: ['site'] }
  const pkg = (): string => pkgWith({ 'areas/a.json': rowsFile({ rows: [SITE_PEER] }) })
  const manifest = (roots: Record<string, string>) => ({ format: 1, profile: 'app', roots })
  const workspace = (files: Record<string, unknown>): string =>
    tree(tmp(), {
      'src/a.ts': 'export {}\n',
      'apps/site/package.json': '{\n  "dependencies": {\n    "astro": "7.4.13"\n  }\n}\n',
      'apps/site/src/b.ts': 'export {}\n',
      ...files,
    })
  const ids = (app: string): string[] =>
    json(app, pkg(), ['--from', '2.29.0', '--profile', 'app']).report.rows.map((r) => r.id)

  it('lists the rows of a site root under --profile app, at the install and inside the package', () => {
    const app = workspace({
      '.basalt/manifest.json': manifest({ src: 'app', 'apps/site/src': 'site' }),
    })
    expect(ids(app)).toEqual(['peer-site'])
    expect(ids(join(app, 'apps/site'))).toEqual(['peer-site'])
  })

  it('reads an install a package below holds', () => {
    const app = workspace({ 'apps/site/.basalt/manifest.json': manifest({ src: 'site' }) })
    expect(ids(app)).toEqual(['peer-site'])
  })

  it('leaves them out where no manifest declares a site', () => {
    expect(ids(workspace({ '.basalt/manifest.json': manifest({ src: 'app' }) }))).toEqual([])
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
