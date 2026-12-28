/**
 * Preset smoke (guardrails section 13): a console-shaped temp project built from the committed
 * fixtures, linted by the real oxlint through the SHIPPED generated preset files. A wrong regex
 * silently matches nothing and an invalid option aborts or pauses a rule, so every form is proven to
 * fire here and not through the plugin directly.
 *
 * Per profile (`bridge`, `parts`, `app`) the project holds every fixture block as its own file. A
 * block that carries rule options or a filename goes into a project that extends the shipped file and
 * sets just that rule's options, shared by the blocks that set the same ones under other paths: each
 * project is one more oxlint start. The plugin is a bundle of the working tree installed as
 * `node_modules/basalt-ui/lint`, next to a byte copy of each shipped preset.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import {
  cleanup,
  makeConsumer,
  run as eject,
} from '../packages/basalt-ui/test/fixtures/eject/harness'

import { installedBase } from '../packages/basalt-ui/scripts/shipped-preset'
import { parseManifest } from '../packages/basalt-ui/src/cli/manifest'
import { OXLINT_PRESET_FILE, renderOxlintPreset } from '../packages/basalt-ui/src/cli/presets'
import plugin from '../packages/basalt-ui/src/lint'
import { findBlanketDisables } from '../packages/basalt-ui/src/lint/blanket-disable'
import { tableOf } from '../packages/basalt-ui/src/lint/factory'
import { buildPreset, OFF_REACT_RULES, REACT_RULES } from '../packages/basalt-ui/src/lint/preset'
import type { Form, Profile } from '../packages/basalt-ui/src/lint/rule-table'
import { isEnabled, presetInput } from '../packages/basalt-ui/src/lint/rule-table'

const ROOT = resolve(import.meta.dir, '..')
const PKG = join(ROOT, 'packages/basalt-ui')
const OXLINT = join(ROOT, 'node_modules/.bin/oxlint')
const FIXTURES = join(PKG, 'test/fixtures/lint')
const RULES = tableOf(plugin)
const INPUT = presetInput(RULES)

const SHIPPED = ['bridge', 'parts', 'app'] as const
type Shipped = (typeof SHIPPED)[number]

/** The `tw-off-law` forms that exist from `parts` upward: silent at bridge, firing at parts. */
const PARTS_ONLY = ['surface-recipe', 'app-color', 'app-color-arbitrary', 'fixed-width']

// ── the fixture blocks ───────────────────────────────────────────────────────────────────────────

type Block = {
  ruleId: string
  form: Form
  kind: 'valid' | 'invalid'
  code: string
  options?: unknown[]
  filename?: string
  /** Class fixtures name their offending tokens in `// expect:` lines. */
  expects: string[]
}

const HEADER = /^\/\/ @(valid|invalid)(?: x\d+)?(?: (\{.*\}))?\s*$/
const DIRECTIVE = /^\/\/ @(filename|options|errors|ts)(?:\s+(.*))?$/

function blocksOf(ruleId: string, form: Form): Block[] {
  const text = readFileSync(join(FIXTURES, form.fixture), 'utf8')
  const expectsOf = (code: string): string[] =>
    [...code.matchAll(/^\/\/ expect: (.+)$/gm)].map((m) => m[1] as string)
  if (!text.split('\n').some((line) => HEADER.test(line))) {
    const valid = readFileSync(join(FIXTURES, form.fixture.replace(/\.tsx$/, '.valid.tsx')), 'utf8')
    return [
      { ruleId, form, kind: 'invalid', code: text, expects: expectsOf(text) },
      { ruleId, form, kind: 'valid', code: valid, expects: [] },
    ]
  }
  const blocks: Block[] = []
  let current: Block | undefined
  const lines: string[] = []
  const close = (): void => {
    if (current) blocks.push({ ...current, code: lines.join('\n').trim() + '\n' })
    lines.length = 0
  }
  for (const line of text.split('\n')) {
    const header = HEADER.exec(line)
    if (header) {
      close()
      current = {
        ruleId,
        form,
        kind: header[1] as Block['kind'],
        code: '',
        expects: [],
        ...(header[2] ? { options: [JSON.parse(header[2]) as unknown] } : {}),
      }
      continue
    }
    if (!current) continue
    const directive = DIRECTIVE.exec(line)
    if (!directive) lines.push(line)
    else if (directive[1] === 'filename') current.filename = (directive[2] ?? '').trim()
    else if (directive[1] === 'options') current.options = [JSON.parse(directive[2] ?? '{}')]
  }
  close()
  return blocks
}

const BLOCKS: Block[] = Object.entries(RULES).flatMap(([ruleId, entry]) =>
  entry.forms.flatMap((form) => blocksOf(ruleId, form)),
)

// ── the temp project ─────────────────────────────────────────────────────────────────────────────

let tmp: string

async function scaffold(dir: string): Promise<void> {
  const nm = join(dir, 'node_modules')
  mkdirSync(join(nm, 'basalt-ui/configs'), { recursive: true })
  mkdirSync(join(nm, '@shadcn'), { recursive: true })
  const build = await Bun.build({
    entrypoints: [join(PKG, 'src/lint/index.ts')],
    outdir: join(nm, 'basalt-ui'),
    target: 'node',
    format: 'esm',
    naming: 'lint.mjs',
  })
  if (!build.success) throw new Error(`plugin bundle failed: ${build.logs.join('\n')}`)
  // The bought rules' wrapper: `@shadcn/lint` stays external and resolves through the symlink below.
  const wrapper = await Bun.build({
    entrypoints: [join(PKG, 'src/lint/shadcn.ts')],
    outdir: join(nm, 'basalt-ui'),
    target: 'node',
    format: 'esm',
    naming: 'shadcn.mjs',
    external: ['@shadcn/lint'],
  })
  if (!wrapper.success) throw new Error(`wrapper bundle failed: ${wrapper.logs.join('\n')}`)
  writeFileSync(
    join(nm, 'basalt-ui/package.json'),
    JSON.stringify({
      name: 'basalt-ui',
      type: 'module',
      exports: { './lint': './lint.mjs', './lint/shadcn': './shadcn.mjs' },
    }),
  )
  for (const profile of SHIPPED) {
    copyFileSync(
      join(PKG, `configs/oxlint-${profile}.json`),
      join(nm, `basalt-ui/configs/oxlint-${profile}.json`),
    )
  }
  symlinkSync(join(PKG, 'node_modules/@shadcn/lint'), join(nm, '@shadcn/lint'))
  // The base the shipped presets extend by path (`../../basalt-config/oxlint.json`).
  symlinkSync(join(PKG, 'node_modules/basalt-config'), join(nm, 'basalt-config'))
  symlinkSync(join(PKG, 'node_modules/tailwindcss'), join(nm, 'tailwindcss'))
  // The sheet is copied into `src/` below, so its import of UI SDK's layer resolves from the project.
  symlinkSync(join(PKG, 'node_modules/@ui-sdk'), join(nm, '@ui-sdk'))
  // The theme the bought rules read: the package's sheet and token file, minus the font import.
  mkdirSync(join(dir, 'src'), { recursive: true })
  copyFileSync(join(PKG, 'src/css/tokens.css'), join(dir, 'src/tokens.css'))
  copyFileSync(join(PKG, 'src/css/touch.css'), join(dir, 'src/touch.css'))
  copyFileSync(join(PKG, 'src/css/cursor.css'), join(dir, 'src/cursor.css'))
  copyFileSync(join(PKG, 'src/css/base.css'), join(dir, 'src/base.css'))
  const sheet = readFileSync(join(PKG, 'src/css/tailwind.css'), 'utf8').replace(
    /^@import '\.\/fonts\.css';\n/m,
    '',
  )
  writeFileSync(join(dir, 'src/styles.css'), sheet.replace("'./tokens.css'", "'./tokens.css'"))
  // A console-shaped project: shadcn's `components.json`, the `@/` alias and its own `components/ui`.
  writeFileSync(
    join(dir, 'components.json'),
    JSON.stringify({
      tailwind: { css: 'src/styles.css' },
      aliases: { ui: '@/components/ui', utils: '@/lib/utils' },
    }),
  )
  writeFileSync(
    join(dir, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { '@/*': ['./src/*'] } } }),
  )
  mkdirSync(join(dir, 'src/components/ui'), { recursive: true })
  writeFileSync(
    join(dir, 'src/components/ui/button.tsx'),
    'export function Button(props: { className?: string }) {\n  return <button className={props.className} />\n}\n',
  )
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'console-fixture', private: true }),
  )
}

type Diagnostic = { message: string; code: string; filename: string }

/** Lint `files` (relative to `cwd`) with the config in `cwd`; stderr must stay empty. */
function lint(cwd: string, files: string[] = ['src']): Diagnostic[] {
  const run = Bun.spawnSync([OXLINT, '--format=json', '-c', '.oxlintrc.json', ...files], { cwd })
  const stderr = run.stderr.toString()
  expect(stderr).toBe('')
  const out = JSON.parse(run.stdout.toString()) as { diagnostics: Diagnostic[] }
  return out.diagnostics
}

function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

const extend = (profile: string): string =>
  `./node_modules/basalt-ui/configs/oxlint-${profile}.json`

const ownDiagnostics = (found: Diagnostic[], ruleId: string): Diagnostic[] =>
  found.filter((d) => d.code === `basalt(${ruleId})`)

const fixOf = (form: Form): string => form.fix.replace(/[.\s]+$/, '')

/** A block runs in the shared project unless it needs its own options or file path. */
const needsOwnProject = (block: Block): boolean =>
  block.options !== undefined || block.filename !== undefined

/** A form the preset switches off at a profile through the rule's `formsOff` option. */
const formOffAt = (block: Block, profile: Shipped): boolean => {
  const own = INPUT.options[profile][`basalt/${block.ruleId}`]?.[0] as
    | { formsOff?: readonly string[] }
    | undefined
  return own?.formsOff?.includes(block.form.id) === true
}

const runsAt = (block: Block, profile: Shipped): boolean =>
  INPUT.profiles[profile].includes(`basalt/${block.ruleId}`) &&
  !formOffAt(block, profile) &&
  !(profile === 'bridge' && block.ruleId === 'tw-off-law' && PARTS_ONLY.includes(block.form.id))

/**
 * The ids a shipped preset holds off until the manifest declares two or more `locales`: each project
 * turns them on over it. The preset a translated app gets is rendered in `cli/lint/translated.test.ts`.
 */
const TRANSLATED = Object.fromEntries(INPUT.needsLocales.map((id) => [id, 'error']))

type OwnProject = { rules: Record<string, unknown>; files: Map<string, Block> }

/** One project per set of rule options, and another one for each further block that takes a used path. */
function ownProjects(blocks: Block[]): OwnProject[] {
  const projects: OwnProject[] = []
  for (const block of blocks) {
    const rules: OwnProject['rules'] = block.options
      ? { [`basalt/${block.ruleId}`]: ['error', ...block.options] }
      : {}
    const path = block.filename ?? `src/cases/${block.ruleId}/${block.form.id}.tsx`
    const same = JSON.stringify(rules)
    const free = projects.find((p) => JSON.stringify(p.rules) === same && !p.files.has(path))
    if (free) free.files.set(path, block)
    else projects.push({ rules, files: new Map([[path, block]]) })
  }
  return projects
}

type Outcome = { block: Block; found: Diagnostic[] }
const outcomes: Record<Shipped, Outcome[]> = { bridge: [], parts: [], app: [] }

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'basalt-preset-smoke-'))
  await scaffold(tmp)
  for (const profile of SHIPPED) {
    const shared = join(tmp, profile)
    write(
      join(shared, '.oxlintrc.json'),
      JSON.stringify({ extends: [`../${extend(profile).slice(2)}`], rules: TRANSLATED }),
    )
    const placed = new Map<string, Block>()
    BLOCKS.forEach((block, index) => {
      if (needsOwnProject(block)) return
      const path = `src/cases/${block.ruleId}/${block.form.id}.${block.kind}.${index}.tsx`
      write(join(shared, path), block.code)
      placed.set(path, block)
    })
    const found = lint(shared)
    for (const [path, block] of placed) {
      outcomes[profile].push({ block, found: found.filter((d) => d.filename === path) })
    }
    // Blocks with their own options or file path: the shipped file extended.
    for (const [n, { rules, files }] of ownProjects(BLOCKS.filter(needsOwnProject)).entries()) {
      const dir = join(tmp, `${profile}-own-${n}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({
          extends: [`../${extend(profile).slice(2)}`],
          rules: { ...TRANSLATED, ...rules },
        }),
      )
      for (const [path, block] of files) write(join(dir, path), block.code)
      const found = lint(dir, [...files.keys()])
      for (const [path, block] of files) {
        outcomes[profile].push({ block, found: found.filter((d) => d.filename === path) })
      }
    }
  }
  // A hang guard: the hook is some 70 oxlint starts in a row, several times slower on a busy step host.
}, 300_000)

// Explicit ceiling: bun's 5 s default hook timeout also fails a sync teardown stalled by host load.
afterAll(() => rmSync(tmp, { recursive: true, force: true }), 60_000)

describe('every form fires through the shipped preset', () => {
  const enabled = BLOCKS.filter((b) => b.kind === 'invalid' && isEnabled(b.form))
  it('has a fixture block for every enabled form', () => {
    const forms = Object.values(RULES).flatMap((entry) => entry.forms.filter(isEnabled))
    expect(forms.length).toBeGreaterThan(0)
    const covered = new Set(enabled.map((b) => b.form.fixture))
    expect(forms.filter((f) => !covered.has(f.fixture)).map((f) => f.fixture)).toEqual([])
  })

  for (const profile of SHIPPED) {
    it(`${profile}: each invalid fixture reports its form and names its fix`, () => {
      const missed: string[] = []
      for (const { block, found } of outcomes[profile]) {
        if (block.kind !== 'invalid' || !isEnabled(block.form) || !runsAt(block, profile)) continue
        const label = `${block.ruleId}/${block.form.id}`
        // The host hides a finding under a blanket `/* oxlint-disable */`, the rule's own included:
        // oxlint behaviour, not a regex that matched nothing. The rule cannot report it, so the text
        // scan (`findBlanketDisables`, which `v3-gr-5`'s weakened-config check runs) must.
        if (found.length === 0 && findBlanketDisables(block.code).length > 0) continue
        const own = ownDiagnostics(found, block.ruleId)
        // A block may report other forms of its rule (`@errors`); one must name this form's fix.
        const named = own.some((d) => d.message.includes(fixOf(block.form)))
        const subjects = block.expects.filter((s) => !own.some((d) => d.message.includes(s)))
        if (!named || subjects.length > 0) missed.push(`${label} (${own.length} found)`)
      }
      expect(missed).toEqual([])
    })
  }

  it('tw-off-law parts-only forms stay silent at bridge and fire at parts', () => {
    for (const id of PARTS_ONLY) {
      const form = RULES['tw-off-law']?.forms.find((f) => f.id === id)
      expect(form).toBeDefined()
      const at = (profile: Shipped): number =>
        outcomes[profile]
          .filter((o) => o.block.kind === 'invalid' && o.block.form.id === id)
          .reduce((sum, o) => sum + ownDiagnostics(o.found, 'tw-off-law').length, 0)
      expect([id, at('bridge')]).toEqual([id, 0])
      expect(at('parts')).toBeGreaterThan(0)
    }
  })
})

describe('every valid fixture lints clean at its profile', () => {
  for (const profile of SHIPPED) {
    it(`${profile}: a valid block is clean of its own rule`, () => {
      const dirty = outcomes[profile]
        .filter(({ block }) => block.kind === 'valid')
        .flatMap(({ block, found }) =>
          ownDiagnostics(found, block.ruleId).map(
            (d) => `${block.ruleId}/${block.form.id}: ${d.code} ${d.message}`,
          ),
        )
      expect(dirty).toEqual([])
    })
  }

  it('lints at least one valid block per profile', () => {
    for (const profile of SHIPPED) {
      expect(outcomes[profile].filter((o) => o.block.kind === 'valid').length).toBeGreaterThan(20)
    }
  })
})

describe('the bought rules fire through the preset', () => {
  const OFFENDERS: { rule: string; file: string; code: string }[] = [
    {
      rule: 'no-raw-colors',
      file: 'raw-color',
      code: `export const a = <div className="bg-red-500" />`,
    },
    {
      rule: 'no-arbitrary-values',
      file: 'arbitrary',
      code: `export const a = <div className="p-[13px]" />`,
    },
    {
      rule: 'no-unknown-classes',
      file: 'unknown',
      code: `export const a = <div className="rounded-huge" />`,
    },
    {
      rule: 'no-inline-styles',
      file: 'inline',
      code: `export const a = <div style={{ color: 'red' }} />`,
    },
  ]
  const restyle = (spec: string): string =>
    `import { Button } from '${spec}'\nexport const a = <Button className="p-4" />`

  for (const profile of SHIPPED) {
    it(`${profile}: one offender per bought rule is reported`, () => {
      const dir = join(tmp, `bought-${profile}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: [`../${extend(profile).slice(2)}`] }),
      )
      for (const o of OFFENDERS) write(join(dir, `src/${o.file}.tsx`), o.code)
      const spec = profile === 'bridge' ? '@/components/ui/button' : 'basalt-ui/ui/button'
      write(join(dir, 'src/restyle.tsx'), restyle(spec))
      write(
        join(dir, 'src/static.tsx'),
        `import { Button } from '${spec}'\nexport const a = (c: string) => <Button className={\`bg-\${c}\`} />`,
      )
      const found = lint(dir).map((d) => `${d.code}@${d.filename}`)
      for (const o of OFFENDERS) expect(found).toContain(`shadcn(${o.rule})@src/${o.file}.tsx`)
      expect(found).toContain('shadcn(no-restyle)@src/restyle.tsx')
      expect(found).toContain('shadcn(require-static-classes)@src/static.tsx')
    })
  }
})

// One seeded offender per React rule the `parts` and `app` presets carry (`REACT_RULES`).
const REACT_OFFENDERS: Readonly<Record<(typeof REACT_RULES)[number], string>> = {
  'react/globals': `let renders = 0
export function A() {
  renders += 1
  return <div />
}`,
  'react/immutability': `export function A(props: { item: { seen: boolean } }) {
  props.item.seen = true
  return <div />
}`,
  'react/incompatible-library': `import { useVirtualizer } from '@tanstack/react-virtual'
export function A() {
  const list = useVirtualizer({ count: 1, getScrollElement: () => null, estimateSize: () => 1 })
  return <div>{list.getTotalSize()}</div>
}`,
  'react/preserve-manual-memoization': `import { useMemo } from 'react'
declare const focus: { read: (n: number) => string }
declare function build(name: string): number[]
declare function split(a: number[], b: number[]): string
export function A({ name, cut }: { name: string; cut: number }) {
  const rows = useMemo(() => build(name), [name])
  const kept = rows.filter((row) => row >= cut)
  const total = kept.length
  const text = useMemo(
    () => split(kept.map((row) => row), rows.filter((row) => row < cut)),
    [rows, kept, cut],
  )
  return <div title={focus.read(total)}>{text}</div>
}`,
  'react/refs': `import { useRef } from 'react'
export function A() {
  const seen = useRef(0)
  return <div>{seen.current}</div>
}`,
  'react/set-state-in-effect': `import { useEffect, useState } from 'react'
export function A() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(true)
  }, [])
  return <div>{String(ready)}</div>
}`,
  'no-constant-binary-expression': `export const a = (name: string) => ({ name }) ?? name`,
  'react/rules-of-hooks': `import { useState } from 'react'
export function A({ on }: { on: boolean }) {
  if (on) useState(0)
  return <div />
}`,
  'react/jsx-key': `export const A = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((item) => (
      <li>{item}</li>
    ))}
  </ul>
)`,
}

describe('the React rules fire through the parts and app presets', () => {
  const fileOf = (rule: string): string => `src/${rule.replace('/', '-')}.tsx`
  // oxlint prints the hooks rule under its `react-hooks` plugin name.
  const idOf = (rule: string): string => {
    if (rule === 'react/rules-of-hooks') return 'react-hooks(rules-of-hooks)'
    return rule.includes('/') ? rule.replace(/^(.+)\/(.+)$/, '$1($2)') : `eslint(${rule})`
  }

  for (const profile of ['parts', 'app'] as const) {
    it(`${profile}: each seeded offender fails with its rule`, () => {
      const dir = join(tmp, `react-${profile}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: [`../${extend(profile).slice(2)}`] }),
      )
      for (const rule of REACT_RULES) write(join(dir, fileOf(rule)), REACT_OFFENDERS[rule])
      const found = lint(dir)
      for (const rule of REACT_RULES) {
        const hit = found.find((d) => d.filename === fileOf(rule) && d.code === idOf(rule))
        const severity = OFF_REACT_RULES.includes(rule) ? undefined : 'error'
        expect({ rule, severity: hit?.severity }).toEqual({ rule, severity })
      }
    })
  }
})

describe('zones and roots', () => {
  const generated = (inputs: Parameters<typeof buildPreset>[0]): object | undefined =>
    buildPreset(inputs) as object | undefined
  const base = {
    table: RULES,
    pins: { oxlint: '1.95.0', shadcnLint: '0.2.5' },
    contracts: [],
    uiSlots: {},
  }

  const project = (name: string, config: object | undefined, files: Record<string, string>) => {
    const dir = join(tmp, name)
    write(join(dir, '.oxlintrc.json'), JSON.stringify(config))
    for (const [path, code] of Object.entries(files)) write(join(dir, path), code)
    return dir
  }
  const hits = (found: Diagnostic[], file: string, rule: string): number =>
    found.filter((d) => d.filename === file && d.code === rule).length

  it('a mixed-root manifest resolves a different profile per file', () => {
    const roots: Record<string, Profile | 'tokens'> = {
      'apps/desktop/src': 'app',
      'apps/gallery/src': 'parts',
      'apps/console/src': 'bridge',
      'apps/share/src': 'tokens',
    }
    const config = generated({ ...base, profile: 'bridge', roots: roots as never })
    const probe = `export const a = <div className="md:flex overflow-auto" />`
    const files = Object.fromEntries(Object.keys(roots).map((r) => [`${r}/probe.tsx`, probe]))
    // A parts root keeps its rules in a components/ui folder: zone V is bridge-only.
    files['apps/gallery/src/components/ui/x.tsx'] = probe
    const dir = project('mixed', config, files)
    const found = lint(dir, ['apps'])
    const at = (root: string, rule: string): number => hits(found, `${root}/probe.tsx`, rule)
    expect(at('apps/desktop/src', 'basalt(viewport-keyed)')).toBe(1)
    expect(at('apps/desktop/src', 'basalt(raw-scroll)')).toBe(1)
    expect(at('apps/gallery/src', 'basalt(raw-scroll)')).toBe(1)
    expect(hits(found, 'apps/gallery/src/components/ui/x.tsx', 'basalt(viewport-keyed)')).toBe(1)
    expect(at('apps/console/src', 'basalt(viewport-keyed)')).toBe(1)
    // raw-scroll is not a bridge id: the same file is silent in the bridge root.
    expect(at('apps/console/src', 'basalt(raw-scroll)')).toBe(0)
    // tokens: no oxlint rule runs at all.
    expect(found.filter((d) => d.filename.startsWith('apps/share/')).map((d) => d.code)).toEqual([])
  })

  it('zone B: a declared bespoke directory passes positioned geometry and marks, the same file fails outside it', () => {
    // A consumer's `.basalt/manifest.json` declaring its game table, through the preset `sync` writes.
    const read = parseManifest(
      JSON.stringify({ profile: 'app', version: '3.0.0', bespoke: ['src/table'] }),
    )
    if (!('manifest' in read)) throw new Error(read.error)
    const config = {
      ...(JSON.parse(renderOxlintPreset(read.manifest, PKG) ?? 'null') as object),
      // The project is no install: the base is the one this repo has.
      extends: [installedBase()],
    }
    const seats = [
      "import type { CSSProperties } from 'react'",
      'type Seat = { id: string; name: string; x: number; y: number }',
      'export function Seats({ seats }: { seats: readonly Seat[] }) {',
      '  return (',
      '    <div className="relative">',
      '      {seats.map((seat) => (',
      '        <div',
      '          key={seat.id}',
      '          className="absolute left-(--x) top-(--y)"',
      "          style={{ '--x': `${seat.x}%`, '--y': `${seat.y}%` } as CSSProperties}",
      '        >',
      '          {seat.name}',
      '        </div>',
      '      ))}',
      '      <svg viewBox="0 0 100 100" aria-label="Table">',
      '        {seats.map((seat) => (',
      '          <circle key={seat.id} cx={seat.x} cy={seat.y} r={4} />',
      '        ))}',
      '      </svg>',
      '      <button type="button">Reveal</button>',
      '    </div>',
      '  )',
      '}',
    ].join('\n')
    const dir = project('bespoke', config, {
      'src/table/seats.tsx': seats,
      'src/room/seats.tsx': seats,
    })
    const found = lint(dir, ['src'])
    const bypass = (file: string): string[] =>
      found
        .filter((d) => d.filename === file && d.code === 'basalt(primitive-bypass)')
        .map((d) => d.message.split(':')[0] ?? '')
    // Inside: the geometry and the marks pass; the raw control is still reported.
    expect(bypass('src/table/seats.tsx')).toEqual(['`<button>`'])
    // Outside: the same file reports the positioned div and the mapped circles too.
    expect(bypass('src/room/seats.tsx')).toEqual([
      '`<div> --x set from a datum`',
      '`<circle> mapped over data`',
      '`<button>`',
    ])
    // Everything else still lints inside: an inline `left` is no-inline-styles' to report.
    const inline = 'export const a = (x: number) => <div style={{ left: x }} />'
    const inlineDir = project('bespoke-inline', config, { 'src/table/inline.tsx': inline })
    expect(lint(inlineDir, ['src']).map((d) => d.code)).toContain('shadcn(no-inline-styles)')
    // A CSS-module member is no static class: a bespoke surface may hand a ghost Button its ink from
    // its own stylesheet. The same snippet outside the declared directory is still refused.
    const reveal = [
      "import { Button } from 'basalt-ui/ui/button'",
      "import styles from './table.module.css'",
      'export function Reveal() {',
      '  return (',
      '    <span className={styles.frame}>',
      '      <Button variant="ghost" size="sm" className={styles.reset}>Reveal</Button>',
      '    </span>',
      '  )',
      '}',
    ].join('\n')
    const revealDir = project('bespoke-reveal', config, {
      'src/table/reveal.tsx': reveal,
      'src/room/reveal.tsx': reveal,
    })
    const revealFound = lint(revealDir, ['src'])
    expect(
      revealFound.filter((d) => d.filename === 'src/table/reveal.tsx').map((d) => d.code),
    ).not.toContain('shadcn(require-static-classes)')
    expect(
      revealFound.filter((d) => d.filename === 'src/room/reveal.tsx').map((d) => d.code),
    ).toContain('shadcn(require-static-classes)')
  })

  it('a third-party editor in a bespoke directory', () => {
    // The worked case of docs/third-party-editor.md: an editor that draws its own surface, mounted in a declared
    // directory. The same two files under src/room, outside any zone, must give the same import-boundary result.
    const read = parseManifest(
      JSON.stringify({
        profile: 'app',
        version: '3.0.0',
        bespoke: ['src/features/draw'],
        classPrefixes: ['excalidraw'],
      }),
    )
    if (!('manifest' in read)) throw new Error(read.error)
    const config = {
      ...(JSON.parse(renderOxlintPreset(read.manifest, PKG) ?? 'null') as object),
      extends: [installedBase()],
    }
    const editor = (color: string) =>
      [
        "import { Excalidraw } from '@excalidraw/excalidraw'",
        "import { DrawCanvas } from 'basalt-ui-draw/react'",
        "import { useResolvedTokens } from 'basalt-ui'",
        '',
        'export function Canvas() {',
        '  const tokens = useResolvedTokens()',
        '  return (',
        '    <div className="excalidraw-host">',
        `      <DrawCanvas theme="light" initialData={${color}} />`,
        '      <Excalidraw initialData={{ appState: { viewBackgroundColor: String(tokens?.canvas ?? "") } }} />',
        '    </div>',
        '  )',
        '}',
      ].join('\n')
    const hexColor = "'#1e1e1e'"
    const tokenColor = "String(tokens?.canvas ?? '')"
    const files = {
      'src/features/draw/canvas.tsx': editor(tokenColor),
      'src/features/draw/hex.tsx': editor(hexColor),
      'src/room/canvas.tsx': editor(tokenColor),
      'src/room/hex.tsx': editor(hexColor),
    }
    const dir = project('editor', config, files)
    const found = lint(dir, ['src'])
    for (const file of Object.keys(files)) {
      expect(hits(found, file, 'basalt(import-boundary)')).toBe(0)
    }
    expect(hits(found, 'src/features/draw/hex.tsx', 'basalt(color-literal)')).toBe(1)
    expect(hits(found, 'src/features/draw/canvas.tsx', 'basalt(color-literal)')).toBe(0)
  })

  it('zone E turns no-restyle off in an ejected file and keeps it on at the call site', () => {
    const config = generated({
      ...base,
      profile: 'parts',
      ejected: ['src/components/ui/card.tsx'],
      contracts: [],
    })
    const restyle = `import { Button } from 'basalt-ui/ui/button'\nexport const a = <Button className="p-4" />`
    const dir = project('zone-e', config, {
      'src/components/ui/card.tsx': restyle,
      'src/page.tsx': restyle,
    })
    const found = lint(dir, ['src/components', 'src/page.tsx'])
    expect(hits(found, 'src/components/ui/card.tsx', 'shadcn(no-restyle)')).toBe(0)
    expect(hits(found, 'src/page.tsx', 'shadcn(no-restyle)')).toBeGreaterThan(0)
  })

  it('zone V (vendored shadcn files) is off at bridge only', () => {
    const offender = `export const a = <div className="md:flex bg-red-500" />`
    for (const profile of ['bridge', 'parts'] as const) {
      const dir = join(tmp, `vendored-${profile}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: [`../${extend(profile).slice(2)}`] }),
      )
      write(join(dir, 'src/components/ui/button.tsx'), offender)
      write(join(dir, 'src/page.tsx'), offender)
      const found = lint(dir)
      const inside = found.filter((d) => d.filename === 'src/components/ui/button.tsx')
      const outside = found.filter((d) => d.filename === 'src/page.tsx')
      expect(outside.map((d) => d.code)).toContain('basalt(viewport-keyed)')
      if (profile === 'bridge') expect(inside).toEqual([])
      else expect(inside.map((d) => d.code)).toContain('basalt(viewport-keyed)')
    }
  })

  it('a tv the file defines itself reads no string argument as a class; an imported tv still does', () => {
    const local = `const tv = (room: string, command: string, args?: string) => room + command + args
export const a = tv('lamp', 'on', 'hello')
export function cva(...parts: string[]) {
  return parts.join('')
}
export const b = cva('lamp', 'on')`
    const imported = `import { tv } from 'tailwind-variants'
export const c = tv({ base: 'rounded-huge' })`
    for (const profile of ['bridge', 'parts', 'app'] as const) {
      const dir = join(tmp, `local-tv-${profile}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: [`../${extend(profile).slice(2)}`] }),
      )
      write(join(dir, 'src/local.ts'), local)
      write(join(dir, 'src/imported.ts'), imported)
      const found = lint(dir).filter((d) => d.code === 'shadcn(no-unknown-classes)')
      expect(found.filter((d) => d.filename === 'src/local.ts')).toEqual([])
      expect(found.filter((d) => d.filename === 'src/imported.ts')).not.toEqual([])
    }
  })

  it('Pressable takes flex-1 and a token radius, size fill fills a box, and a display or height class still fails', () => {
    const ok = `import { Pressable } from 'basalt-ui/ui/button'
export const a = <Pressable className="flex-1 rounded-ctrl" />
export const b = <Pressable size="fill" className="rounded-chip" />`
    const bad = `import { Pressable } from 'basalt-ui/ui/button'
export const a = <Pressable className="block" />
export const b = <Pressable className="size-full" />
export const c = <Pressable className="h-8" />
export const d = <Pressable className="rounded-full" />`
    for (const profile of ['parts', 'app'] as const) {
      const dir = join(tmp, `pressable-${profile}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: [`../${extend(profile).slice(2)}`] }),
      )
      write(join(dir, 'src/ok.tsx'), ok)
      write(join(dir, 'src/bad.tsx'), bad)
      const found = lint(dir).filter((d) => d.code === 'shadcn(no-restyle)')
      expect(found.filter((d) => d.filename === 'src/ok.tsx')).toEqual([])
      expect(found.filter((d) => d.filename === 'src/bad.tsx')).toHaveLength(4)
    }
  })

  it('a project with no sheet to read lints with no contract-entry warning, and the token radii stay', () => {
    const code = `import { Pressable } from 'basalt-ui/ui/button'
export const a = <Pressable className="rounded-ctrl hover:rounded-chip" />
export const b = <Pressable className="rounded-card" />`
    for (const profile of ['parts', 'app'] as const) {
      // Its own directory: the shared project's components.json names a theme that knows the radii.
      const dir = mkdtempSync(join(tmpdir(), 'basalt-preset-bare-'))
      symlinkSync(join(tmp, 'node_modules'), join(dir, 'node_modules'))
      write(join(dir, '.oxlintrc.json'), JSON.stringify({ extends: [extend(profile)] }))
      write(join(dir, 'src/a.tsx'), code)
      // `lint` also asserts an empty stderr, where the plugin prints its warnings.
      const found = lint(dir).filter((d) => d.code === 'shadcn(no-restyle)')
      rmSync(dir, { recursive: true, force: true })
      expect(found).toHaveLength(1)
    }
  })

  it('no-inline-styles reads vars() from basalt-ui/core/cn as the custom-property literal, and nothing else that is dynamic', () => {
    const ok = `import { vars } from 'basalt-ui/core/cn'
export const a = (x: number) => <span className="left-(--x)" style={vars({ '--x': x })} />
export const b = (x: number) => <span style={{ ...vars({ '--x': x }), '--y': 1 }} />`
    const bad = `import { vars } from './vars'
const at = (x: number): Record<string, string> => ({ '--x': String(x) })
export const a = (x: number) => <span style={at(x)} />
export const b = (x: number) => <span style={{ ...at(x) }} />
export const c = (x: number) => <span style={vars({ '--x': x })} />`
    for (const profile of ['parts', 'app'] as const) {
      const dir = join(tmp, `vars-${profile}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: [`../${extend(profile).slice(2)}`] }),
      )
      write(join(dir, 'src/ok.tsx'), ok)
      write(join(dir, 'src/bad.tsx'), bad)
      const found = lint(dir).filter((d) => d.code === 'shadcn(no-inline-styles)')
      expect(found.filter((d) => d.filename === 'src/ok.tsx')).toEqual([])
      expect(found.filter((d) => d.filename === 'src/bad.tsx')).toHaveLength(3)
    }
  })

  it('no-unknown-classes knows the package radii where no sheet is found, at parts and app', () => {
    for (const profile of ['parts', 'app'] as const) {
      const dir = join(tmp, `radius-${profile}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: [`../${extend(profile).slice(2)}`] }),
      )
      write(
        join(dir, 'src/a.tsx'),
        'export const a = <div className="rounded-ctrl rounded-chip" />',
      )
      const found = lint(dir).filter((d) => d.code === 'shadcn(no-unknown-classes)')
      expect(found).toEqual([])
    }
  })

  it('no-use-before-define fails a closure that reads a later const, at parts and app, never at bridge', () => {
    // n18's round-0 shape: the `announce` callback reads a `const` three lines below it.
    const reads = [
      'export function useIt(open: (cb: () => string) => void) {',
      '  open(() => `${total} items`)',
      '  const total = 3',
      '  return total',
      '}',
    ].join('\n')
    // Hoisted names stay allowed: a function and a type read above their declaration.
    const hoisted = [
      'export const a = (): Later => later()',
      'function later(): Later { return 1 }',
      'type Later = number',
    ].join('\n')
    for (const profile of SHIPPED) {
      const dir = join(tmp, `before-define-${profile}`)
      write(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: [`../${extend(profile).slice(2)}`] }),
      )
      write(join(dir, 'src/reads.ts'), reads)
      write(join(dir, 'src/hoisted.ts'), hoisted)
      const found = lint(dir).filter((d) => d.code === 'eslint(no-use-before-define)')
      expect(found.filter((d) => d.filename === 'src/hoisted.ts')).toEqual([])
      const hits = found.filter((d) => d.filename === 'src/reads.ts')
      if (profile === 'bridge') expect(hits).toEqual([])
      else expect(hits.map((d) => d.message)).toEqual([expect.stringContaining("'total'")])
    }
  })

  it('zone E turns the color forms off for an ejected file and keeps the rest of tw-off-law', () => {
    const config = generated({
      ...base,
      profile: 'app',
      ejected: ['src/components/ui/card.tsx'],
    })
    const code = [
      'export const a = <div className="bg-bad-tint text-bad border-current" />',
      'export const b = <div className="bg-(--basalt-bad-tint) hover:bg-bad-tint/80 hover:bg-accent/50" />',
      'export const c = <div className="!p-2" />',
    ].join('\n')
    const dir = project('zone-e-forms', config, {
      'src/components/ui/card.tsx': code,
      'src/page.tsx': code,
    })
    const found = lint(dir, ['src/components', 'src/page.tsx'])
    const forms = (file: string): string[] =>
      found
        .filter((d) => d.filename === file && d.code === 'basalt(tw-off-law)')
        .map((d) => d.message)
    const named = (file: string, text: string): boolean => forms(file).some((m) => m.includes(text))
    // App code outside zone E still reports every color form.
    expect(named('src/page.tsx', 'own color in app code')).toBe(true)
    // The ejected file keeps no color form, and still reports the alpha on a pre-mixed token and `!`.
    expect(named('src/components/ui/card.tsx', 'own color in app code')).toBe(false)
    expect(named('src/components/ui/card.tsx', 'pre-mixed token')).toBe(true)
    expect(named('src/components/ui/card.tsx', 'cascade')).toBe(true)
  })

  it('an unedited ejected primitive lints clean, for every shipped primitive', () => {
    const fx = makeConsumer('linewatch', { git: true })
    try {
      writeFileSync(
        join(fx.dir, '.basalt/manifest.json'),
        readFileSync(join(fx.dir, '.basalt/manifest.json'), 'utf8')
          .replace('"profile": "parts"', '"profile": "app"')
          .replace('"src": "parts"', '"src": "app"'),
      )
      mkdirSync(join(fx.pkg, 'configs'), { recursive: true })
      for (const profile of SHIPPED) {
        cpSync(
          join(PKG, `configs/oxlint-${profile}.json`),
          join(fx.pkg, `configs/oxlint-${profile}.json`),
        )
      }
      writeFileSync(join(fx.dir, OXLINT_PRESET_FILE), '{}\n')
      const result = eject(fx, ['--all', '--reason', 'every primitive', '--raise', 'lint cycle 2'])
      expect(result.log).toContain('button -> src/components/ui/button.tsx')
      expect(result.code).toBe(0)

      const dir = join(tmp, 'eject-all')
      cpSync(join(tmp, 'app'), dir, { recursive: true })
      cpSync(join(fx.dir, 'src/components/ui'), join(dir, 'src/components/ui'), { recursive: true })
      const preset = JSON.parse(readFileSync(join(fx.dir, OXLINT_PRESET_FILE), 'utf8')) as object
      write(join(dir, '.oxlintrc.json'), JSON.stringify({ ...preset, extends: [installedBase()] }))
      const ejected = (preset as { overrides: { files: string[] }[] }).overrides.flatMap(
        (o) => o.files,
      )
      expect(ejected.length).toBeGreaterThan(30)
      const found = lint(dir, ['src/components/ui'])
      expect(found.map((d) => `${d.filename}: ${d.code} ${d.message}`)).toEqual([])
    } finally {
      cleanup()
    }
  }, 120_000)
})

describe('the site profile reads a bare basalt-ui/static import as a component', () => {
  it('no-restyle fires on a class given to a static part', () => {
    const dir = join(tmp, 'site-bare')
    copyFileSync(
      join(PKG, 'configs/oxlint-site.json'),
      join(tmp, 'node_modules/basalt-ui/configs/oxlint-site.json'),
    )
    write(
      join(dir, '.oxlintrc.json'),
      JSON.stringify({ extends: [`../${extend('site').slice(2)}`] }),
    )
    write(
      join(dir, 'src/static.tsx'),
      `import { SiteHero } from 'basalt-ui/static'\nexport const a = <SiteHero className="p-4" />\n`,
    )
    expect(lint(dir).map((d) => `${d.code}@${d.filename}`)).toContain(
      'shadcn(no-restyle)@src/static.tsx',
    )
  })
})
