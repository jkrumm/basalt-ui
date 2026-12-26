/**
 * The migration ledger: area-file validation, the surface-diff gate, the release step and the
 * generated MIGRATING.md. The CLI is driven against scratch repos via RELEASE_MIGRATING_ROOT.
 */
import {
  cpSync,
  mkdirSync,
  renameSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'bun:test'
import { loadMigrationFiles, newerFiles } from '../src/cli/migrate/rows'
import { serializeShard, shardFile } from './export-surface-shards.mjs'

import {
  AREAS,
  assertPublishable,
  DIGEST_RE,
  digestOf,
  findMisnamed,
  findUncovered,
  LEGACY_BASALT_PATHS,
  loadAreas,
  mergeAreas,
  renderMigrating,
  resolveSince,
  validateArea,
} from './release-migrating'
import type { AreaFile, Row } from './release-migrating'

const SCRIPT = join(import.meta.dir, 'release-migrating.ts')
const PKG = join(import.meta.dir, '..')
const REAL_ROOT = join(PKG, '..', '..')

const seed = (area: string): AreaFile => ({
  schema: 1,
  area,
  rows: [],
  tokens: { renamed: [], valueShifts: [] },
  storage: [],
  urls: [],
  attrs: [],
  rules: [],
})

const scratches: string[] = []
afterAll(() => {
  for (const dir of scratches) rmSync(dir, { recursive: true, force: true })
})

function sh(cwd: string, ...args: string[]): void {
  const r = Bun.spawnSync(args, { cwd, stdout: 'pipe', stderr: 'pipe' })
  if (!r.success) throw new Error(`${args.join(' ')}: ${r.stderr.toString()}`)
}

const basaltSource = (names: string[]) =>
  `export const N = [\n${names.map((n) => `  '${n}',`).join('\n')}\n]\n`

/** One shard file per subpath, as `export-surface.mjs --update` writes them. */
function writeSurface(pkg: string, surface: Record<string, string[]>): void {
  const dir = join(pkg, 'scripts/export-surface')
  mkdirSync(dir, { recursive: true })
  for (const [subpath, names] of Object.entries(surface)) {
    writeFileSync(join(dir, shardFile(subpath)), serializeShard(names))
  }
}

/** A scratch git repo with the minimal tree, committed and tagged v2.29.0. */
function scratch(legacySurface = false): string {
  const dir = mkdtempSync(join(tmpdir(), 'release-migrating-'))
  scratches.push(dir)
  const pkg = join(dir, 'packages/basalt-ui')
  mkdirSync(join(pkg, 'scripts'), { recursive: true })
  mkdirSync(join(pkg, 'src/guard'), { recursive: true })
  cpSync(join(PKG, 'migrations'), join(pkg, 'migrations'), { recursive: true })
  // Lanes add real rows to the area files; the scratch repo starts from the empty seeds.
  for (const area of AREAS) {
    writeFileSync(
      join(pkg, 'migrations/areas', `${area}.json`),
      `${JSON.stringify(seed(area), null, 2)}\n`,
    )
  }
  cpSync(join(PKG, 'MIGRATING.md'), join(pkg, 'MIGRATING.md'))
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({ exports: { '.': {}, './charts': {} } }))
  const taggedSurface = { '.': ['Keep', 'Gone'], './charts': ['Chart'] }
  if (legacySurface) {
    // A tag from before the shard split carries the single-file snapshot.
    writeFileSync(join(pkg, 'scripts/export-surface.json'), JSON.stringify(taggedSurface))
  } else {
    writeSurface(pkg, taggedSurface)
  }
  // A 2.x tag carries the list at its oldest path, under the 2.x name.
  const tagged = join(dir, LEGACY_BASALT_PATHS.at(-1) as string)
  writeFileSync(tagged, basaltSource(['--basalt-a', '--basalt-b']))
  sh(dir, 'git', 'init', '-q', '-b', 'master')
  sh(dir, 'git', 'config', 'user.email', 't@example.com')
  sh(dir, 'git', 'config', 'user.name', 't')
  sh(dir, 'git', 'config', 'commit.gpgsign', 'false')
  sh(dir, 'git', 'config', 'tag.gpgsign', 'false')
  sh(dir, 'git', 'add', '-A')
  sh(dir, 'git', 'commit', '-q', '-m', 'init')
  sh(dir, 'git', 'tag', 'v2.29.0')
  // The tag carries the list at its pre-move path; the working tree carries it where it lives now.
  mkdirSync(join(pkg, 'src/tokens'), { recursive: true })
  renameSync(tagged, join(pkg, 'src/tokens/basalt-names.ts'))
  return dir
}

function run(dir: string, ...args: string[]) {
  const r = Bun.spawnSync(['bun', SCRIPT, ...args], {
    env: { ...process.env, RELEASE_MIGRATING_ROOT: dir },
    stdout: 'pipe',
    stderr: 'pipe',
  })
  return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() }
}

const areaPath = (dir: string, area: string) =>
  join(dir, 'packages/basalt-ui/migrations/areas', `${area}.json`)
const readArea = (dir: string, area: string) =>
  JSON.parse(readFileSync(areaPath(dir, area), 'utf8')) as Record<string, unknown>
const writeArea = (dir: string, area: string, value: unknown) =>
  writeFileSync(areaPath(dir, area), `${JSON.stringify(value, null, 2)}\n`)

/** A name the scratch surface never had, so no gate speaks about it. */
const ROW: Row = { id: 'never', since: 'next', kind: 'removed', from: 'basalt-ui#Never' }
/** The name the release step tests take off the surface. */
const GONE: Row = { id: 'gone', since: 'next', kind: 'removed', from: 'basalt-ui#Gone' }

describe('area files', () => {
  test('19 area files, in order, each valid', () => {
    expect(AREAS).toHaveLength(19)
    const areas = loadAreas(REAL_ROOT)
    expect(areas.map((a) => a.area)).toEqual([...AREAS])
  })

  test('every rewrite row carries a before and after example and a verify line', () => {
    const rewrites = loadAreas(REAL_ROOT).flatMap((a) => a.rows.filter((r) => r.kind === 'rewrite'))
    expect(rewrites.length).toBeGreaterThan(0)
    for (const row of rewrites) {
      expect([
        row.id,
        row.example?.before && row.example.after && row.verify ? 'ok' : 'missing',
      ]).toEqual([row.id, 'ok'])
    }
  })

  test('no row names a codemod: the agent applies a row, no tool does', () => {
    const named = loadAreas(REAL_ROOT).flatMap((a) =>
      a.rows.filter((r) => /codemod/i.test(JSON.stringify(r))).map((r) => r.id),
    )
    expect(named).toEqual([])
  })

  test('a from migrate cannot match is refused, naming the file, the row and the way out', () => {
    const area = (from: string) => ({
      ...seed('ui'),
      rows: [{ id: 'r', since: 'next', kind: 'removed', from }],
    })
    for (const from of [
      'basalt-ui/core/ports#Delta, Status, Tone',
      'basalt-ui/charts#ChartCard (the 2.x card)',
      'the peer range vite ^8',
    ]) {
      expect(() => validateArea('ui.json', 'ui', area(from))).toThrow(
        /ui\.json: rows\[0\]\.from: migrate cannot match .*row 'r'.*one row per symbol/,
      )
    }
    expect(() => validateArea('ui.json', 'ui', area('peer:vite'))).not.toThrow()
  })

  test('a rewrite row without an example or a verify line is refused', () => {
    const area = (row: Record<string, unknown>) => ({ ...seed('ui'), rows: [row] })
    const base = { id: 'r', since: 'next', kind: 'rewrite', from: 'basalt-ui#A', to: 'B' }
    expect(() => validateArea('ui.json', 'ui', area({ ...base, verify: 'tsc' }))).toThrow(/example/)
    expect(() =>
      validateArea('ui.json', 'ui', area({ ...base, example: { before: 'a', after: 'b' } })),
    ).toThrow(/verify/)
    expect(() =>
      validateArea('ui.json', 'ui', area({ ...base, codemod: 'x', verify: 'tsc' })),
    ).toThrow()
  })
})

describe('since', () => {
  const area = (row: Record<string, unknown>) => ({ ...seed('ui'), rows: [row] })
  const base = { id: 'r', kind: 'removed', from: 'basalt-ui#A' }

  test('a row without since is refused, naming the placeholder', () => {
    expect(() => validateArea('ui.json', 'ui', area(base))).toThrow(
      /ui\.json: rows\[0\]\.since: missing.*"next"/,
    )
  })

  test('every other list needs it too', () => {
    const value = {
      ...seed('ui'),
      tokens: { renamed: [], valueShifts: [{ token: 't', from: '1', to: '2' }] },
    }
    expect(() => validateArea('ui.json', 'ui', value)).toThrow(/valueShifts\[0\]\.since/)
  })

  test('it is a stable x.y.z or "next"', () => {
    for (const since of ['3', '3.1', 'v3.1.0', '3.1.0-rc.1', 'soon', '']) {
      expect(() => validateArea('ui.json', 'ui', area({ ...base, since }))).toThrow(/since/)
    }
    for (const since of ['3.1.0', 'next']) {
      expect(() => validateArea('ui.json', 'ui', area({ ...base, since }))).not.toThrow()
    }
  })

  test('--check refuses a guessed version and accepts "next"', () => {
    const dir = scratch()
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [{ ...ROW, since: '3.1.0' }] })
    const guessed = run(dir, '--check')
    expect(guessed.code).not.toBe(0)
    expect(guessed.out).toContain('since 3.1.0 is not released (newest: 3.0.0): write "next"')
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [ROW] })
    expect(run(dir, '--check').code).toBe(0)
  })

  test('after a dated release, a new entry that copies a released version is refused', () => {
    const dir = scratch()
    const shipped = { ...ROW, since: '3.0.0' }
    const ui = readArea(dir, 'ui')
    writeArea(dir, 'ui', { ...ui, rows: [shipped] })
    sh(dir, 'git', 'add', '-A')
    sh(dir, 'git', 'commit', '-q', '-m', 'release')
    sh(dir, 'git', 'tag', 'v3.0.0')
    expect(run(dir, '--check').code).toBe(0)

    const copied = { ...shipped, id: 'copied' }
    writeArea(dir, 'ui', { ...ui, rows: [shipped, copied] })
    const refused = run(dir, '--check')
    expect(refused.code).not.toBe(0)
    expect(refused.out).toContain('copied: not in the previous release')
    expect(run(dir, '3.1.0').code).not.toBe(0)

    const shift = { since: '3.0.0', token: '--basalt-a', from: '1', to: '2' }
    writeArea(dir, 'ui', {
      ...ui,
      rows: [shipped],
      tokens: { renamed: [], valueShifts: [shift] },
    })
    expect(run(dir, '--check').out).toContain('--basalt-a: not in the previous release')

    // A shipped row turned into another break is a new entry; its words may be corrected.
    writeArea(dir, 'ui', { ...ui, rows: [{ ...shipped, kind: 'manual' }] })
    expect(run(dir, '--check').out).toContain('never: not in the previous release')
    writeArea(dir, 'ui', { ...ui, rows: [{ ...shipped, note: 'a clearer note' }] })
    expect(run(dir, '--check').code).toBe(0)

    writeArea(dir, 'ui', { ...ui, rows: [shipped, { ...copied, since: 'next' }] })
    expect(run(dir, '--check').code).toBe(0)
  })

  test('the release step refuses a row past the version it cuts', () => {
    const dir = scratch()
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [{ ...ROW, since: '3.1.0' }] })
    expect(run(dir, '3.0.0').code).not.toBe(0)
  })

  test('a row older than the previous tag covers no removal after it', () => {
    const dir = scratch()
    sh(dir, 'git', 'tag', 'v3.0.0')
    writeSurface(join(dir, 'packages/basalt-ui'), { '.': ['Keep'], './charts': ['Chart'] })
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [{ ...GONE, since: '3.0.0' }] })
    const blocked = run(dir, '3.1.0')
    expect(blocked.code).not.toBe(0)
    expect(blocked.out).toContain('basalt-ui#Gone')
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [GONE] })
    expect(run(dir, '3.1.0').code).toBe(0)
  })

  test('a package that still says "next" is refused; resolved, it passes', () => {
    const dir = scratch()
    const pkg = join(dir, 'packages/basalt-ui')
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [ROW] })
    expect(() => assertPublishable(pkg)).toThrow(/unreleased rows.*areas\/ui\.json/)
    const refused = run(dir, '--packed', pkg)
    expect(refused.code).not.toBe(0)
    resolveSince(pkg, '3.1.0')
    expect(() => assertPublishable(pkg)).not.toThrow()
    expect(run(dir, '--packed', pkg).code).toBe(0)
  })

  test('a package with no rows is refused', () => {
    const empty = mkdtempSync(join(tmpdir(), 'release-migrating-empty-'))
    scratches.push(empty)
    expect(() => assertPublishable(empty)).toThrow(/carries no migrations/)
  })

  test('resolving rewrites the placeholder alone, not a note that quotes it', () => {
    const dir = scratch()
    const note = 'write "since": "next" on a new row'
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [{ ...ROW, note }] })
    resolveSince(join(dir, 'packages/basalt-ui'), '3.2.0')
    expect(readArea(dir, 'ui').rows).toEqual([{ ...ROW, since: '3.2.0', note }])
  })

  test('npm publish runs the packed check, and the release commits the resolved areas', () => {
    const pkg = JSON.parse(readFileSync(join(PKG, 'package.json'), 'utf8'))
    expect(pkg.scripts.prepublishOnly).toBe(
      'bun run build && bun run typecheck && bun scripts/release-migrating.ts --packed .',
    )
    expect(pkg.files).toContain('migrations/areas/*.json')
    const releaserc = readFileSync(join(REAL_ROOT, '.releaserc.json'), 'utf8')
    expect(releaserc).toContain('"packages/basalt-ui/migrations/areas/*.json"')
  })
})

const walked = (from: string) => newerFiles(loadMigrationFiles(PKG), from).map((f) => f.source)

describe('legacy-1x floor', () => {
  test('a 1.x install walks the floor file and reaches 3.0.0', () => {
    expect(walked('1.40.3')).toContain('areas/legacy-1x.json')
    expect(walked('1.41.0')).toContain('areas/legacy-1x.json')
  })

  test('a 2.x install does not', () => {
    expect(walked('2.29.0')).not.toContain('areas/legacy-1x.json')
  })
})

describe('--check', () => {
  test('exits 0 on empty areas', () => {
    expect(run(scratch(), '--check').code).toBe(0)
  })

  test('exits 0 on the committed state', () => {
    expect(run(REAL_ROOT, '--check').code).toBe(0)
  })

  const mutations: [string, (v: Record<string, unknown>) => unknown][] = [
    ['wrong schema', (v) => ({ ...v, schema: 2 })],
    ['extra key', (v) => ({ ...v, extra: 1 })],
    ['wrong area', (v) => ({ ...v, area: 'ui' })],
    [
      'non-string from',
      (v) => ({ ...v, rows: [{ id: 'a', since: 'next', kind: 'removed', from: 3 }] }),
    ],
    [
      'unknown row key',
      (v) => ({ ...v, rows: [{ id: 'a', since: 'next', kind: 'removed', from: 'f', bogus: 1 }] }),
    ],
    [
      'bad profile',
      (v) => ({
        ...v,
        rows: [{ id: 'a', since: 'next', kind: 'removed', from: 'f', profiles: ['x'] }],
      }),
    ],
    [
      'unknown kind',
      (v) => ({ ...v, rows: [{ id: 'a', since: 'next', kind: 'k', from: 'f', to: 't' }] }),
    ],
    [
      'row without from',
      (v) => ({ ...v, rows: [{ id: 'a', since: 'next', kind: 'renamed', to: 't' }] }),
    ],
    [
      'row with an empty from',
      (v) => ({ ...v, rows: [{ id: 'a', since: 'next', kind: 'renamed', from: '', to: 't' }] }),
    ],
    [
      'renamed row without to',
      (v) => ({ ...v, rows: [{ id: 'a', since: 'next', kind: 'renamed', from: 'f' }] }),
    ],
    ['empty file-level from', (v) => ({ ...v, from: '' })],
    ['non-string file-level to', (v) => ({ ...v, to: 3 })],
    ['bad file-level profile', (v) => ({ ...v, profiles: ['x'] })],
    [
      'flag row without to',
      (v) => ({ ...v, rows: [{ id: 'a', since: 'next', kind: 'flag', from: 'f' }] }),
    ],
  ]
  for (const [name, mutate] of mutations) {
    test(`fails closed: ${name}`, () => {
      expect(() => validateArea('tokens.json', 'tokens', mutate({ ...seed('tokens') }))).toThrow(
        'tokens.json',
      )
    })
  }

  test('the CLI fails closed, naming the file', () => {
    const dir = scratch()
    writeArea(dir, 'tokens', { ...readArea(dir, 'tokens'), schema: 2 })
    const r = run(dir, '--check')
    expect(r.code).not.toBe(0)
    expect(r.out).toContain('tokens.json')
  })

  test('a file-level from, to and profiles are accepted and the merge ignores them', () => {
    const dir = scratch()
    writeArea(dir, 'legacy-1x', {
      ...readArea(dir, 'legacy-1x'),
      from: '>=1.40 <2',
      to: '3.0.0',
      profiles: ['app'],
      rows: [{ id: 'floor', since: '3.0.0', kind: 'removed', from: 'basalt-ui#Never' }],
    })
    expect(run(dir, '--check').code).toBe(0)
    const merged = mergeAreas(loadAreas(dir))
    expect(merged.rows.map((r) => r.id)).toEqual(['floor'])
  })

  test('fails closed: duplicate row id across two files', () => {
    const dir = scratch()
    for (const area of ['tokens', 'ui']) {
      writeArea(dir, area, {
        ...readArea(dir, area),
        rows: [{ id: 'dup', since: 'next', kind: 'removed', from: 'f' }],
      })
    }
    const r = run(dir, '--check')
    expect(r.code).not.toBe(0)
    expect(r.out).toContain('duplicate id')
  })

  test('fails closed: extra and missing files', () => {
    const dir = scratch()
    writeFileSync(areaPath(dir, 'bogus'), JSON.stringify(seed('bogus')))
    expect(run(dir, '--check').code).not.toBe(0)
    rmSync(areaPath(dir, 'bogus'))
    rmSync(areaPath(dir, 'ui'))
    expect(run(dir, '--check').code).not.toBe(0)
  })

  test('a removing row on a symbol the package still exports is refused', () => {
    const dir = scratch()
    const row = { ...ROW, id: 'keep', from: 'basalt-ui#Keep' }
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [row] })
    const r = run(dir, '--check')
    expect(r.code).not.toBe(0)
    expect(r.out).toContain(`keep: 'basalt-ui#Keep' is still importable: write "replace"`)
    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [{ ...row, kind: 'replace', to: 'x' }] })
    expect(run(dir, '--check').code).toBe(0)
  })

  test('without a tag it warns and passes', () => {
    const dir = scratch()
    sh(dir, 'git', 'tag', '-d', 'v2.29.0')
    const r = run(dir, '--check')
    expect(r.code).toBe(0)
    expect(r.out).toContain('surface diff skipped')
  })

  test('a bad version is a usage error', () => {
    expect(run(scratch(), 'nope').code).toBe(2)
  })
})

describe('findMisnamed', () => {
  const surface = { '.': ['Kept'], './ui/meter': ['Meter'] }
  const exportsMap = {
    '.': {},
    './ui/*': {},
    './ui/index': null,
    './configs/*': './configs/*',
  }
  const misnamed = (kind: string, from: string): number =>
    findMisnamed([{ id: 'r', since: 'next', kind, from }], surface, exportsMap).length

  test('a removing row on a bare symbol or module that still imports is named', () => {
    for (const kind of ['removed', 'renamed', 'moved']) {
      expect(misnamed(kind, 'basalt-ui#Kept')).toBe(1)
    }
    expect(misnamed('removed', 'basalt-ui/ui/meter')).toBe(1)
    expect(misnamed('removed', 'basalt-ui#Gone')).toBe(0)
  })

  test('a member, an any-import glob and a module only a pattern matches may be removed', () => {
    expect(misnamed('removed', 'basalt-ui#Kept.member')).toBe(0)
    expect(misnamed('removed-prop', 'basalt-ui#Kept.member')).toBe(0)
    expect(misnamed('removed', 'basalt-ui#*')).toBe(0)
    expect(misnamed('removed', 'basalt-ui/ui/preview-card')).toBe(0)
    expect(misnamed('removed', 'basalt-ui/configs/oxlint.json')).toBe(0)
  })

  test('any other row names a module the exports map lists', () => {
    expect(misnamed('rewrite', 'basalt-ui/ui#Meter.zones')).toBe(1)
    expect(misnamed('replace', 'basalt-ui/ui/index')).toBe(1)
    expect(misnamed('rewrite', 'basalt-ui/ui/meter#Meter.zones')).toBe(0)
    expect(misnamed('replace', 'basalt-ui#Kept')).toBe(0)
    expect(misnamed('rewrite', 'recharts')).toBe(0)
  })

  test('a prop row names one attribute of a component', () => {
    const area = (from: string) => ({
      ...seed('ui'),
      rows: [{ id: 'r', since: 'next', kind: 'removed-prop', from }],
    })
    for (const from of [
      'basalt-ui/table#col.meter.segments',
      'basalt-ui/cards#MailList.actions[].onClick',
      'basalt-ui/table#useDataTable.look',
      'basalt-ui/table#BasaltDataTable',
    ]) {
      expect(() => validateArea('ui.json', 'ui', area(from))).toThrow(/Component\.attribute/)
    }
    expect(() =>
      validateArea('ui.json', 'ui', area('basalt-ui/ui/progress#Ring.aria-label')),
    ).not.toThrow()
  })
})

describe('findUncovered', () => {
  const prev = { '.': ['A', 'B'], './x': ['C', 'D'] }
  const now = { '.': ['A'], './x': ['C', 'D'] }
  const none = mergeAreas(AREAS.map(seed))
  const withRows = (rows: Row[]) => ({ ...none, rows })

  test('removed symbol without a row is listed', () => {
    expect(findUncovered(prev, now, [], [], none)).toEqual(['basalt-ui#B'])
  })

  test('exact row covers it', () => {
    const merged = withRows([{ id: 'b', since: 'next', kind: 'k', from: 'basalt-ui#B' }])
    expect(findUncovered(prev, now, [], [], merged)).toEqual([])
  })

  test('a bare-subpath row covers every symbol of the subpath', () => {
    const merged = withRows([{ id: 'x', since: 'next', kind: 'k', from: 'basalt-ui/x' }])
    expect(findUncovered(prev, { '.': ['A', 'B'] }, [], [], merged)).toEqual([])
    expect(findUncovered(prev, { '.': ['A'] }, [], [], merged)).toEqual(['basalt-ui#B'])
  })

  test('a moved symbol still needs a row', () => {
    const moved = { '.': ['A'], './y': ['B'], './x': ['C', 'D'] }
    expect(findUncovered(prev, moved, [], [], none)).toEqual(['basalt-ui#B'])
  })

  test('removed --basalt name needs a row or a tokens.renamed from', () => {
    expect(findUncovered({}, {}, ['--basalt-x'], [], none)).toEqual(['--basalt-x'])
    const row = withRows([{ id: 'v', since: 'next', kind: 'k', from: '--basalt-x' }])
    expect(findUncovered({}, {}, ['--basalt-x'], [], row)).toEqual([])
    const renamed = {
      ...none,
      tokens: {
        ...none.tokens,
        renamed: [{ since: 'next', from: '--basalt-x', to: '--basalt-y' }],
      },
    }
    expect(findUncovered({}, {}, ['--basalt-x'], ['--basalt-y'], renamed)).toEqual([])
  })

  test('a prefix row covers every old name whose new twin is still emitted, and only those', () => {
    const prefix = withRows([
      { id: 'p', since: 'next', kind: 'renamed', from: '--old-*', to: '--basalt-*' },
    ])
    expect(findUncovered({}, {}, ['--old-x', '--old-gone'], ['--basalt-x'], prefix)).toEqual([
      '--old-gone',
    ])
  })

  test('additions never fail', () => {
    const added = { ...prev, './z': ['Q'] }
    expect(findUncovered(prev, added, ['--basalt-a'], ['--basalt-a', '--basalt-b'], none)).toEqual(
      [],
    )
  })

  test('a removed subpath that exports no names needs a row naming the module', () => {
    const before = { './lint': [], '.': [] }
    expect(findUncovered(before, { '.': [] }, [], [], none)).toEqual(['basalt-ui/lint'])
    const row = withRows([{ id: 'l', since: 'next', kind: 'removed', from: 'basalt-ui/lint' }])
    expect(findUncovered(before, { '.': [] }, [], [], row)).toEqual([])
  })

  test('symbol rows do not cover the removed subpath itself', () => {
    const rows = withRows(
      ['C', 'D'].map((name) => ({
        id: name,
        since: 'next',
        kind: 'removed',
        from: `basalt-ui/x#${name}`,
      })),
    )
    expect(findUncovered(prev, { '.': ['A', 'B'] }, [], [], rows)).toEqual(['basalt-ui/x'])
  })

  test('result is sorted', () => {
    expect(findUncovered({ '.': ['Z', 'M'] }, {}, ['--basalt-q'], [], none)).toEqual([
      '--basalt-q',
      'basalt-ui',
      'basalt-ui#M',
      'basalt-ui#Z',
    ])
  })
})

describe('release step', () => {
  test('a previous tag with the legacy single-file snapshot still feeds the gate', () => {
    const dir = scratch(true)
    writeSurface(join(dir, 'packages/basalt-ui'), { '.': ['Keep'], './charts': ['Chart'] })
    const blocked = run(dir, '3.0.0')
    expect(blocked.code).not.toBe(0)
    expect(blocked.out).toContain('basalt-ui#Gone')
  })

  test('gate blocks without writing; a row lets it through', () => {
    const dir = scratch()
    const pkg = join(dir, 'packages/basalt-ui')
    const before = readFileSync(join(pkg, 'MIGRATING.md'), 'utf8')
    writeSurface(pkg, { '.': ['Keep'], './charts': ['Chart'] })

    const blocked = run(dir, '3.0.0')
    expect(blocked.code).not.toBe(0)
    expect(blocked.out).toContain('1 removed or renamed public name(s) have no migration row')
    expect(blocked.out).toContain('basalt-ui#Gone')
    expect(readArea(dir, 'ui').rows).toEqual([])
    expect(readFileSync(join(pkg, 'MIGRATING.md'), 'utf8')).toBe(before)

    writeArea(dir, 'ui', { ...readArea(dir, 'ui'), rows: [GONE] })
    const ok = run(dir, '3.0.0')
    expect(ok.code).toBe(0)
    expect(readArea(dir, 'ui').rows).toEqual([{ ...GONE, since: '3.0.0' }])
    const rendered = readFileSync(join(pkg, 'MIGRATING.md'), 'utf8')
    expect(rendered).toContain('## 3.0.0\n\n### ui')
    expect(rendered).not.toContain('## Unreleased')
    expect(rendered).toContain('`basalt-ui#Gone` (removed, `gone`)')
  })

  test('no previous tag fails closed', () => {
    const dir = scratch()
    sh(dir, 'git', 'tag', '-d', 'v2.29.0')
    expect(run(dir, '3.0.0').code).not.toBe(0)
  })
})

describe('MIGRATING.md', () => {
  const committed = readFileSync(join(PKG, 'MIGRATING.md'), 'utf8')
  const areas = loadAreas(REAL_ROOT)

  test('matches the areas, or is pending the next render', () => {
    const digest = DIGEST_RE.exec(committed)?.[1]
    expect(digest).toBeDefined()
    expect(committed.startsWith('# Migrating basalt-ui\n')).toBe(true)
    if (digest === digestOf(mergeAreas(areas))) {
      expect(committed).toBe(renderMigrating(areas, digest))
    }
  })

  test('--check-header refuses a second digest line, and none', () => {
    const dir = scratch()
    const target = join(dir, 'packages/basalt-ui/MIGRATING.md')
    const one = renderMigrating(areas, 'a'.repeat(64))
    const line = `${one.split('\n').find((l) => DIGEST_RE.test(l))}\n`
    writeFileSync(target, one)
    expect(run(dir, '--check-header').code).toBe(0)
    for (const text of [one.replace(line, () => line + line), one.replace(line, '')]) {
      writeFileSync(target, text)
      expect(run(dir, '--check-header').code).toBe(1)
    }
  })

  test('is grouped by version, then area, and is deterministic', () => {
    expect(committed).toMatch(/\n## (?:Unreleased|3\.\d+\.\d+)\n\n### /)
    expect(renderMigrating(areas, 'd')).toBe(renderMigrating(areas, 'd'))
  })

  test('merging concatenates in AREAS order', () => {
    const seeded = AREAS.map((area, i) => ({
      ...seed(area),
      rows: [{ id: `r${i}`, since: 'next', kind: 'removed', from: `f${i}` }],
    }))
    expect(mergeAreas(seeded).rows.map((r) => r.id)).toEqual(AREAS.map((_, i) => `r${i}`))
  })

  test('one heading per version, newest first; rewrite rows lead their area', () => {
    const md = renderMigrating(
      [
        {
          ...seed('ui'),
          rows: [
            { id: 'old', since: '3.0.0', kind: 'removed', from: 'basalt-ui#Old' },
            {
              id: 'a',
              since: '3.10.0',
              kind: 'renamed',
              from: 'basalt-ui#A',
              to: 'basalt-ui#B',
              manual: true,
              note: 'why it moved',
            },
            {
              id: 'rw',
              since: '3.10.0',
              kind: 'rewrite',
              from: 'basalt-ui#C',
              to: '<C />',
              example: { before: '<C a />', after: '<C b />' },
              verify: 'tsc',
            },
            { id: 'mid', since: '3.9.0', kind: 'removed', from: 'basalt-ui#M' },
            { id: 'new', since: 'next', kind: 'removed', from: 'basalt-ui#N' },
          ],
        },
        {
          ...seed('tokens'),
          rows: [
            { id: 't1', since: '3.10.0', kind: 'renamed', from: '--a', to: '--b' },
            { id: 't2', since: '3.10.0', kind: 'removed', from: '--gone', note: 'a | b' },
          ],
          tokens: {
            renamed: [{ since: '3.10.0', from: '--basalt-a', to: '--basalt-b' }],
            valueShifts: [{ since: '3.10.0', token: '--basalt-c', from: '1', to: '2' }],
          },
          storage: [{ since: '3.10.0', key: 'k', action: 'rename', to: 'k2' }],
          urls: [{ since: '3.10.0', store: 's', golden: 'g' }],
          attrs: [{ since: '3.10.0', from: 'a', to: 'b' }],
          rules: [{ since: '3.10.0', old: 'o', new: 'n', severity: 'error' }],
        },
      ],
      'd',
    )
    expect(md.match(/^## .+$/gm)).toEqual(['## Unreleased', '## 3.10.0', '## 3.9.0', '## 3.0.0'])
    const section = md.slice(md.indexOf('## 3.10.0'), md.indexOf('## 3.9.0'))
    expect(section.indexOf('#### `basalt-ui#C`')).toBeLessThan(section.indexOf('- `basalt-ui#A`'))
    expect(section).toContain('Before:\n\n```text\n<C a />\n```')
    expect(section).toContain('After:\n\n```text\n<C b />\n```')
    expect(section).toContain(
      '- `basalt-ui#A` → `basalt-ui#B` (renamed, manual, `a`): why it moved',
    )
    expect(section).toContain(
      '| From | To |\n|-|-|\n| `--a` | `--b` |\n| `--gone` | (removed): a \\| b |',
    )
    expect(section).toContain('| `--basalt-c` | `1` → `2` |')
    for (const label of ['Storage:', 'URLs:', 'Attributes:', 'Lint rules:']) {
      expect(section).toContain(label)
    }
  })
})
