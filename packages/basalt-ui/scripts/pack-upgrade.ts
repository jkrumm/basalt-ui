/**
 * A break in a 3.x minor reaches an app through the packed CLI (pack-test.sh runs it; on its own:
 * bun scripts/pack-upgrade.ts <absolute path to basalt-ui-*.tgz>).
 *
 * From the tarball it builds two releases of a fixture history: 3.0.0 (every shipped row dated there)
 * and 3.1.0, which renames `CountBadge`'s `max` prop to `cap` and carries its one row, written as
 * `next` and resolved by the release's own step. A scratch app moves from one to the other:
 * `migrate --from 3.0.0` names exactly that row, the row's one edit makes tsc pass again, and
 * `--from 2.29.0` lists it beside the 2.x rows. The unresolved package is refused by the publish check.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'

import type { MigrateReport, ReportRow } from '../src/cli/migrate'
import { UNRELEASED, loadMigrationFiles } from '../src/cli/migrate/rows'
import { AREAS, resolveSince } from './release-migrating'

const PKG = join(import.meta.dirname, '..')
const OLD_ROW_ID = 'tok-css-accent'
const ROW = {
  id: 'fixture-countbadge-cap',
  since: UNRELEASED,
  kind: 'renamed-prop',
  from: 'basalt-ui/ui/badge#CountBadge.max',
  to: 'cap',
  profiles: ['parts', 'app'],
  verify: 'tsc',
}

function expect(what: string, ok: boolean, detail = ''): void {
  if (!ok) throw new Error(`pack-upgrade: FAILED: ${what}${detail === '' ? '' : `\n${detail}`}`)
  console.log(`  ok: ${what}`)
}

function exec(cwd: string, args: string[]): { code: number; out: string } {
  const r = Bun.spawnSync(args, { cwd, stdout: 'pipe', stderr: 'pipe' })
  return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() }
}

function must(cwd: string, args: string[]): string {
  const r = exec(cwd, args)
  if (r.code !== 0) throw new Error(`pack-upgrade: ${args.join(' ')} exited ${r.code}\n${r.out}`)
  return r.out
}

function replaceOnce(path: string, from: string, to: string): void {
  const text = readFileSync(path, 'utf8')
  if (text.split(from).length !== 2) {
    throw new Error(`pack-upgrade: expected exactly one '${from}' in ${path}`)
  }
  writeFileSync(
    path,
    text.replace(from, () => to),
  )
}

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}

const work = mkdtempSync(join(tmpdir(), 'basalt-upgrade-'))
// bun extracts each warm `bun add` into $TMPDIR and never removes it: the scratch carries its own, removed in finally.
process.env['BUN_TMPDIR'] = work
// cooldown_bun writes its bunfig here (cooldown-install.sh).
process.env['XDG_CONFIG_HOME'] = work

/** `bun add` under the release cooldown, as every pack-test install. */
const bunAdd = (cwd: string, specs: string[]) =>
  must(cwd, [
    'bash',
    '-c',
    '. "$0"; cooldown_bun add "$@"',
    join(PKG, 'scripts/cooldown-install.sh'),
    ...specs,
  ])

function unpack(tgz: string, name: string): string {
  const dir = join(work, name)
  mkdirSync(dir)
  must(dir, ['tar', '-xzf', tgz])
  return join(dir, 'package')
}

/** Packs a package dir and returns the tarball; its lifecycle scripts have nothing to build. */
function pack(dir: string, name: string): string {
  const out = join(work, name)
  mkdirSync(out)
  must(dir, ['bun', 'pm', 'pack', '--ignore-scripts', '--destination', out])
  const version = readJson(join(dir, 'package.json')).version as string
  return join(out, `basalt-ui-${version}.tgz`)
}

const publishCheck = (dir: string) =>
  exec(PKG, ['bun', 'scripts/release-migrating.ts', '--packed', dir])

function main(tgz: string): void {
  console.log('==> upgrade: a 3.x break reaches an app through migrate --from')
  const shipped = unpack(tgz, 'shipped')
  expect(
    'the tarball carries every area file, and every entry of it names a since',
    loadMigrationFiles(shipped).length === AREAS.length,
  )

  // The fixture's history: whatever the tree holds today shipped as 3.0.0.
  for (const area of AREAS) {
    const path = join(shipped, 'migrations/areas', `${area}.json`)
    writeFileSync(path, readFileSync(path, 'utf8').replace(/("since"\s*:\s*)"[^"]*"/g, '$1"3.0.0"'))
  }
  const manifest = readJson(join(shipped, 'package.json'))
  writeJson(join(shipped, 'package.json'), { ...manifest, version: '3.0.0' })
  const first = pack(shipped, 'pack-3.0.0')

  const next = join(work, 'next')
  cpSync(shipped, next, { recursive: true })
  writeJson(join(next, 'package.json'), { ...manifest, version: '3.1.0' })
  replaceOnce(join(next, 'dist/ui/badge.d.ts'), '    max?: number;', '    cap?: number;')
  replaceOnce(
    join(next, 'dist/ui/badge.js'),
    'function CountBadge({\n  count,\n  max',
    'function CountBadge({\n  count,\n  cap: max',
  )
  const areaPath = join(next, 'migrations/areas/ui.json')
  const area = readJson(areaPath)
  writeJson(areaPath, { ...area, rows: [...(area.rows as unknown[]), ROW] })

  const unresolved = publishCheck(unpack(pack(next, 'pack-unresolved'), 'unpacked-unresolved'))
  expect(
    'a packed tarball that still says "next" is refused',
    unresolved.code !== 0 && unresolved.out.includes('must not be published'),
    unresolved.out,
  )
  resolveSince(next, '3.1.0')
  const second = pack(next, 'pack-3.1.0')
  const resolved = publishCheck(unpack(second, 'unpacked-3.1.0'))
  expect('the resolved tarball passes the same check', resolved.code === 0, resolved.out)

  const app = join(work, 'app')
  mkdirSync(join(app, 'src'), { recursive: true })
  writeJson(join(app, 'package.json'), { name: 'pack-upgrade-app', private: true, type: 'module' })
  writeJson(join(app, 'tsconfig.json'), {
    extends: 'basalt-ui/configs/tsconfig.react-app.json',
    compilerOptions: { noEmit: true, types: [] },
    include: ['src'],
  })
  writeFileSync(
    join(app, 'src/app.tsx'),
    "import { CountBadge } from 'basalt-ui/ui/badge'\n\nexport const Unread = () => <CountBadge count={120} max={9} />\n",
  )
  // A 2.x token still read in app CSS: its 2.x name comes from the row, so this file spells none.
  const oldName = loadMigrationFiles(shipped)
    .flatMap((f) => f.rows)
    .find((r) => r.id === OLD_ROW_ID)?.from
  expect(`the tarball carries the row ${OLD_ROW_ID}`, oldName !== undefined)
  writeFileSync(join(app, 'src/app.css'), `.old { color: var(${oldName}); }\n`)

  const own = readJson(join(PKG, 'package.json')) as {
    peerDependencies: Record<string, string>
    devDependencies: Record<string, string>
  }
  const peers = [
    'react',
    'react-dom',
    'class-variance-authority',
    'clsx',
    'tailwind-merge',
  ].flatMap((name) =>
    own.peerDependencies[name] === undefined ? [] : [`${name}@${own.peerDependencies[name]}`],
  )
  // The consumer's compiler is the native pin: the package's `typescript` is the 6.0 API alias,
  // which links no `tsc`.
  const types = [
    `typescript@${own.devDependencies['@typescript/native']?.split('@').pop()}`,
    ...['@types/react', '@types/react-dom'].map(
      (name) => `${name}@${own.devDependencies[name] ?? own.devDependencies['@types/react']}`,
    ),
  ]
  const tsc = () => exec(app, ['./node_modules/.bin/tsc', '-p', 'tsconfig.json'])
  const cli = (...flags: string[]) =>
    exec(app, ['./node_modules/.bin/basalt-ui', 'migrate', '--profile', 'parts', ...flags])
  const report = (from: string): MigrateReport => {
    const r = cli('--from', from, '--json')
    if (r.code !== 0) throw new Error(`pack-upgrade: migrate --from ${from}: ${r.out}`)
    return JSON.parse(r.out) as MigrateReport
  }

  bunAdd(app, [first, ...peers, ...types])
  const before = tsc()
  expect('on 3.0.0 the app passes tsc', before.code === 0, before.out)
  bunAdd(app, [second])
  const broken = tsc()
  expect(
    'on 3.1.0 the old prop fails tsc',
    broken.code !== 0 && broken.out.includes("'max'"),
    broken.out,
  )

  const minor = report('3.0.0')
  expect(
    'migrate --from 3.0.0 --json returns exactly the one new row',
    minor.rows.map((r) => r.id).join() === ROW.id &&
      minor.rows[0]?.since === '3.1.0' &&
      [
        minor.tokens.renamed,
        minor.tokens.valueShifts,
        minor.storage,
        minor.attrs,
        minor.rules,
      ].every((list) => list.length === 0),
    JSON.stringify(minor, null, 2),
  )
  const all = report('2.29.0').rows
  expect(
    'migrate --from 2.29.0 returns it together with the 2.x rows',
    all.some((r) => r.id === ROW.id) &&
      all.some((r) => r.id === OLD_ROW_ID) &&
      all.every((r) => r.id === ROW.id || r.since === '3.0.0'),
    all.map((r) => `${r.id} ${r.since}`).join('\n'),
  )
  expect(
    '--check fails while the old prop is written',
    cli('--from', '3.0.0', '--check').code === 1,
  )

  // The row's one edit, applied where the report points: nothing is searched for by hand.
  applyPropRename(app, minor.rows[0] as ReportRow)
  const after = tsc()
  expect("after the row's one edit the app passes tsc", after.code === 0, after.out)
  expect('--check passes', cli('--from', '3.0.0', '--check').code === 0)
}

/** `module#Component.prop` → `to`, on the component's own tag, in the files the row names. */
function applyPropRename(app: string, row: ReportRow): void {
  const [component, prop] = (row.from.split('#')[1] ?? '').split('.')
  const tag = new RegExp(`(<${component}\\b[^>]*?\\s)${prop}=`, 'g')
  for (const file of new Set(row.at.map((site) => site.slice(0, site.lastIndexOf(':'))))) {
    const path = join(app, file)
    writeFileSync(path, readFileSync(path, 'utf8').replace(tag, `$1${row.to}=`))
  }
}

const tgz = process.argv[2]
if (tgz === undefined || !isAbsolute(tgz)) {
  console.error('usage: bun scripts/pack-upgrade.ts <absolute path to basalt-ui-*.tgz>')
  process.exit(2)
}
try {
  main(tgz)
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
} finally {
  rmSync(work, { recursive: true, force: true })
}
