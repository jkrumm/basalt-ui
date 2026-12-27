/**
 * The generated oxlint presets against the rule table (guardrails sections 6, 9, 10): which ids run
 * at which profile, `tokens` shipping none, the a11y component map, the oxfmt preset, the pins and
 * the drift gate. The preset firing through the real oxlint is the root `oxlint-preset-smoke` test.
 */
import { afterAll, describe, expect, it } from 'bun:test'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { renderOxlintPreset } from '../src/cli/presets'
import plugin from '../src/lint'
import { tableOf } from '../src/lint/factory'
import {
  a11yComponents,
  buildPreset,
  holdsReactRules,
  isManagedRuleId,
  isManagedRuleSetting,
  pascal,
  OFF_REACT_RULES,
  REACT_RULES,
} from '../src/lint/preset'
import { SLOTS, UI_SDK_PARTS } from '../src/ui/slots'

const PKG = resolve(import.meta.dir, '..')
const ROOT = resolve(PKG, '../..')
const GEN = join(PKG, 'scripts/gen-oxlint.ts')
const RULES = tableOf(plugin)

type Preset = { rules: Record<string, unknown>; settings: Record<string, unknown> }
const read = (name: string): Preset =>
  JSON.parse(readFileSync(join(PKG, 'configs', name), 'utf8')) as Preset

/** The numbered ids of guardrails section 4 that a consumer preset can carry. */
const NUMBERED = [
  'viewport-keyed',
  'dark-fork',
  'fixed-color',
  'status-fill-as-text',
  'raw-scroll',
  'tw-off-law',
  'app-spacing',
  'import-boundary',
  'primitive-bypass',
  'control-home',
  'router-search',
  'data-primitive',
  'untrusted-markdown',
  'color-literal',
  'waiver-needs-reason',
  'page-root',
  'motion-off-scale',
  'motion-literal',
  'query-home',
  'format-home',
  'gradient-text',
  'emoji-chrome',
  'inert-control',
  'native-title',
  'site-copy',
  'no-eyebrow',
  'waiver-needs-mark',
  'app-copy',
  'short-hex',
  'old-anatomy',
]
/** Runs only where the manifest declares two or more `locales`, so no shipped preset holds it on. */
const TRANSLATED_ONLY = 'label-literal'
const numbers = (...ns: number[]): string[] => ns.map((n) => `basalt/${NUMBERED[n - 1]}`).toSorted()
const basaltOn = (preset: Preset): string[] =>
  Object.entries(preset.rules)
    .filter(([name, level]) => name.startsWith('basalt/') && level !== 'off')
    .map(([name]) => name)
    .toSorted()

describe('profiles', () => {
  it('has every numbered id in the rule table', () => {
    expect(Object.keys(RULES).toSorted()).toEqual(
      [...NUMBERED, 'logical-properties', TRANSLATED_ONLY].toSorted(),
    )
  })

  it('tokens yields no oxlint preset', () => {
    const inputs = {
      table: RULES,
      pins: { oxlint: '1.95.0', shadcnLint: '0.2.5' },
      contracts: [],
      uiSlots: {},
    }
    expect(buildPreset({ ...inputs, profile: 'tokens' })).toBeUndefined()
    expect(existsSync(join(PKG, 'configs/oxlint-tokens.json'))).toBe(false)
  })

  it('bridge runs exactly ids 1-4, 6, 14, 15, 17, 18, 20-24, 26, 27, 29, 30', () => {
    expect(basaltOn(read('oxlint-bridge.json'))).toEqual(
      numbers(1, 2, 3, 4, 6, 14, 15, 17, 18, 20, 21, 22, 23, 24, 26, 27, 29, 30),
    )
  })

  it('parts runs ids 1-15, 17-24, 26, 27, 29, 30', () => {
    expect(basaltOn(read('oxlint-parts.json'))).toEqual(
      numbers(
        ...NUMBERED.slice(0, 15).map((_, i) => i + 1),
        17,
        18,
        19,
        20,
        21,
        22,
        23,
        24,
        26,
        27,
        29,
        30,
      ),
    )
  })

  it('writes a rule in its first release at warn, in every shipped profile', () => {
    for (const profile of ['bridge', 'parts', 'app', 'site']) {
      const { rules } = read(`oxlint-${profile}.json`)
      for (const id of [
        'gradient-text',
        'emoji-chrome',
        'inert-control',
        'native-title',
        'waiver-needs-mark',
        'short-hex',
        'old-anatomy',
      ]) {
        expect(rules[`basalt/${id}`]).toBe('warn')
      }
    }
  })

  it('promoted site-copy and no-eyebrow to error, so the edit hook refuses them', () => {
    for (const profile of ['bridge', 'parts', 'app', 'site']) {
      expect(read(`oxlint-${profile}.json`).rules['basalt/no-eyebrow']).toBe('error')
    }
    expect(read('oxlint-site.json').rules['basalt/site-copy']).toBe('error')
  })

  it('app runs ids 1-24 and 26-30 (page-root and app-copy are app-only)', () => {
    expect(basaltOn(read('oxlint-app.json'))).toEqual(
      numbers(...NUMBERED.slice(0, 24).map((_, i) => i + 1), 26, 27, 28, 29, 30),
    )
  })

  it('writes app-copy at error in the app preset and off in the others', () => {
    expect(read('oxlint-app.json').rules['basalt/app-copy']).toBe('error')
    for (const profile of ['bridge', 'parts', 'site']) {
      expect(read(`oxlint-${profile}.json`).rules['basalt/app-copy']).toBe('off')
    }
  })

  it('site runs the bridge ids, logical-properties, site-copy (25) and no-eyebrow (26), waiver-needs-mark (27), short-hex (29), old-anatomy (30), and no app-structure id', () => {
    expect(basaltOn(read('oxlint-site.json'))).toEqual(
      [
        ...numbers(1, 2, 3, 4, 6, 14, 15, 17, 18, 20, 21, 22, 23, 24, 25, 26, 27, 29, 30),
        'basalt/logical-properties',
      ].toSorted(),
    )
    expect(read('oxlint-site.json').rules['basalt/tw-off-law']).toEqual([
      'error',
      { profile: 'bridge' },
    ])
  })

  it('no shipped preset runs the literal-text guards: an app turns them on with its locales', () => {
    for (const profile of ['bridge', 'parts', 'app', 'site']) {
      const { rules } = read(`oxlint-${profile}.json`)
      expect([undefined, 'off']).toContain(rules[`basalt/${TRANSLATED_ONLY}`] as string | undefined)
      expect([undefined, 'off']).toContain(rules['react/jsx-no-literals'] as string | undefined)
    }
  })

  it('logical-properties runs at site only', () => {
    for (const file of ['oxlint-bridge.json', 'oxlint-parts.json', 'oxlint-app.json']) {
      expect(read(file).rules['basalt/logical-properties']).toBe('off')
    }
    expect(read('oxlint-site.json').rules['basalt/logical-properties']).toBe('error')
  })

  it('writes the table options, never typed in the generator', () => {
    expect(read('oxlint-bridge.json').rules['basalt/tw-off-law']).toEqual([
      'error',
      { profile: 'bridge' },
    ])
    expect(read('oxlint-parts.json').rules['basalt/tw-off-law']).toBe('error')
  })

  it('refuses the hotkeys engine at app only, where basalt-ui/shell may be imported', () => {
    expect(read('oxlint-app.json').rules['basalt/import-boundary']).toBe('error')
    expect(read('oxlint-parts.json').rules['basalt/import-boundary']).toEqual([
      'error',
      { formsOff: ['hotkeys'] },
    ])
  })

  it('runs the five bought token rules everywhere; no-restyle points at own components at bridge', () => {
    for (const file of [
      'oxlint-bridge.json',
      'oxlint-parts.json',
      'oxlint-app.json',
      'oxlint-site.json',
    ]) {
      const { rules } = read(file)
      for (const rule of [
        'no-raw-colors',
        'no-arbitrary-values',
        'no-unknown-classes',
        'no-inline-styles',
        'require-static-classes',
      ]) {
        const setting = rules[`shadcn/${rule}`]
        expect(Array.isArray(setting) ? setting[0] : setting).toBe('error')
      }
    }
    // The options are lint-1.12 and lint-1.16: grid tracks pass, and the advice fits the basalt rules.
    const options = (file: string, rule: string): Record<string, unknown> =>
      (read(file).rules[`shadcn/${rule}`] as [string, Record<string, unknown>])[1]
    expect(options('oxlint-app.json', 'no-arbitrary-values')['allow']).toContain('grid-cols-[*]')
    expect(String(options('oxlint-app.json', 'no-raw-colors')['message'])).not.toContain('--color-')
    const restyle = (file: string): { componentImports: string[]; contracts: unknown[] } =>
      (read(file).rules['shadcn/no-restyle'] as [string, never])[1]
    expect(restyle('oxlint-bridge.json').componentImports).toEqual(['(?:^|/)components/ui(?:/|$)'])
    expect(restyle('oxlint-bridge.json').contracts).toEqual([])
    expect(restyle('oxlint-parts.json').componentImports).toEqual(['^basalt-ui/ui/'])
    expect(restyle('oxlint-parts.json').contracts.length).toBeGreaterThan(0)
    expect(restyle('oxlint-site.json').componentImports).toEqual([
      '^basalt-ui/(?:ui/|static(?:/|$))',
    ])
    expect(restyle('oxlint-site.json').contracts).toEqual([])
  })
})

describe('React rules', () => {
  it("parts and app run them; bridge and site leave oxlint's own defaults alone", () => {
    for (const rule of REACT_RULES) {
      for (const profile of ['parts', 'app'] as const) {
        const level = OFF_REACT_RULES.includes(rule) ? 'off' : 'error'
        expect(read(`oxlint-${profile}.json`).rules[rule]).toEqual([level])
      }
      for (const profile of ['bridge', 'site'] as const) {
        expect(read(`oxlint-${profile}.json`).rules[rule]).toBeUndefined()
      }
    }
  })

  it('are managed ids under every spelling oxlint prints', () => {
    for (const rule of REACT_RULES) expect(isManagedRuleId(rule)).toBe(true)
    expect(isManagedRuleId('react-hooks/rules-of-hooks')).toBe(true)
    expect(isManagedRuleId('eslint/no-constant-binary-expression')).toBe(true)
    expect(isManagedRuleId('react-hooks/set-state-in-effect')).toBe(true)
    expect(isManagedRuleId('react-hooks/exhaustive-deps')).toBe(false)
  })

  it('are managed only where a file lints at parts or app', () => {
    for (const profile of ['tokens', 'bridge', 'site']) {
      expect(holdsReactRules({ profile })).toBe(false)
      expect(holdsReactRules({ profile, roots: { 'apps/new': 'app' } })).toBe(true)
    }
    expect(holdsReactRules(null)).toBe(true)
    for (const rule of REACT_RULES) {
      expect(isManagedRuleId(rule, false)).toBe(false)
      expect(isManagedRuleSetting(rule, 'off', false)).toBe(false)
    }
    // The rest of the managed ids do not depend on the profile.
    expect(isManagedRuleId('no-use-before-define', false)).toBe(true)
    expect(isManagedRuleId('basalt/color-literal', false)).toBe(true)
  })

  it('a hand-set error is no weakening; any other setting is', () => {
    expect(isManagedRuleSetting('react/rules-of-hooks', 'error')).toBe(false)
    expect(isManagedRuleSetting('react-hooks/rules-of-hooks', ['error'])).toBe(false)
    for (const setting of [
      'off',
      'warn',
      0,
      ['warn'],
      ['error', { checkFragmentShorthand: false }],
    ]) {
      expect(isManagedRuleSetting('react/rules-of-hooks', setting)).toBe(true)
    }
    // Every other managed id is the preset's to set, at any level.
    expect(isManagedRuleSetting('basalt/color-literal', 'error')).toBe(true)
    expect(isManagedRuleSetting('no-use-before-define', 'error')).toBe(true)
  })
})

describe('pins', () => {
  it('writes the exact pins and the installed oxlint equals the one written', () => {
    const { pins } = read('oxlint-parts.json').settings['basalt'] as {
      pins: Record<string, string>
    }
    expect(pins).toEqual({ oxlint: '1.96.0', '@shadcn/lint': '0.2.5' })
    const installed = JSON.parse(
      readFileSync(join(ROOT, 'node_modules/oxlint/package.json'), 'utf8'),
    ) as { version: string }
    expect(installed.version).toBe(pins['oxlint'] as string)
    const run = Bun.spawnSync([join(ROOT, 'node_modules/.bin/oxlint'), '--version'])
    expect(run.stdout.toString()).toContain(pins['oxlint'] as string)
  })
})

describe('jsx-a11y and oxfmt', () => {
  it('maps every ui/* part to a component in settings.jsx-a11y.components', () => {
    const { components } = read('oxlint-parts.json').settings['jsx-a11y'] as {
      components: Record<string, string>
    }
    // By part name: on UI SDK the slot is the library's (`toast-region` is `ToastViewport`).
    const parts = Object.entries(SLOTS).flatMap(([module, slots]) =>
      Object.keys(UI_SDK_PARTS[module] ?? {}).length > 0
        ? Object.keys(UI_SDK_PARTS[module]!)
        : slots,
    )
    expect(parts.length).toBeGreaterThan(50)
    for (const part of parts) expect(components[pascal(part)]).toBeString()
    expect(components['Button']).toBe('button')
    expect(a11yComponents(SLOTS)).toEqual(components)
    // A renamed slot keeps its part's role: the map is by part name, never by the slot UI SDK gives it.
    expect(
      a11yComponents(
        { tabs: ['tabs-tab', 'tabs-panel'] },
        { tabs: { 'tabs-trigger': 'tabs-tab', 'tabs-content': 'tabs-panel' } },
      ),
    ).toEqual({ TabsTrigger: 'TabsTrigger', TabsContent: 'div' })
  })

  it('lets a dialog popup carry a key handler while a bare div still needs a role', () => {
    const dir = mkdtempSync(join(tmpdir(), 'basalt-a11y-dialog-'))
    writeFileSync(
      join(dir, 'oxlintrc.json'),
      JSON.stringify({
        plugins: ['jsx-a11y'],
        categories: { correctness: 'off' },
        rules: {
          'jsx-a11y/no-static-element-interactions': 'error',
          'jsx-a11y/no-noninteractive-element-interactions': 'error',
        },
        settings: { 'jsx-a11y': read('oxlint-parts.json').settings['jsx-a11y'] },
      }),
    )
    writeFileSync(
      join(dir, 'probe.tsx'),
      [
        'export const a = <DialogContent onKeyDown={() => {}} title="x">b</DialogContent>',
        'export const b = <AlertDialogContent onKeyDown={() => {}}>b</AlertDialogContent>',
        'export const c = <SheetContent onKeyDown={() => {}} title="x">b</SheetContent>',
        'export const d = <div onKeyDown={() => {}}>b</div>',
        '',
      ].join('\n'),
    )
    const run = Bun.spawnSync(
      [join(ROOT, 'node_modules/.bin/oxlint'), '--format=json', '-c', 'oxlintrc.json', 'probe.tsx'],
      { cwd: dir },
    )
    const { diagnostics } = JSON.parse(run.stdout.toString()) as {
      diagnostics: { labels: { span: { line: number } }[] }[]
    }
    expect(diagnostics.map((d) => d.labels[0]?.span.line)).toEqual([4])
    rmSync(dir, { recursive: true, force: true })
  })

  it('enables sortTailwindcss in the oxfmt preset and keeps the base options', () => {
    const preset = JSON.parse(
      readFileSync(join(PKG, 'configs/oxfmt-tailwind.json'), 'utf8'),
    ) as Record<string, unknown>
    const base = JSON.parse(readFileSync(join(PKG, 'configs/oxfmt.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(preset['sortTailwindcss']).toEqual({ functions: ['cn', 'clsx', 'cx', 'cva'] })
    expect(preset).toMatchObject(base)
  })
})

describe('gen-oxlint --check', () => {
  const copy = mkdtempSync(join(tmpdir(), 'basalt-gen-oxlint-'))
  afterAll(() => rmSync(copy, { recursive: true, force: true }))
  const check = (dir?: string): number =>
    Bun.spawnSync(['bun', GEN, '--check', ...(dir ? [`--configs-dir=${dir}`] : [])], { cwd: ROOT })
      .exitCode ?? -1

  it('exits 0 on the committed presets', () => {
    expect(check()).toBe(0)
  })

  it('exits 1 after one byte of a generated preset changes', () => {
    cpSync(join(PKG, 'configs'), copy, { recursive: true })
    expect(check(copy)).toBe(0)
    const file = join(copy, 'oxlint-parts.json')
    const text = readFileSync(file, 'utf8')
    const at = text.indexOf('"error"')
    writeFileSync(file, `${text.slice(0, at)}"errot"${text.slice(at + '"error"'.length)}`)
    expect(check(copy)).toBe(1)
  })
})

describe('the preset sync writes into an app', () => {
  it('reaches the basalt-config base the app declares, under an isolated install', () => {
    const dir = mkdtempSync(join(tmpdir(), 'basalt-app-base-'))
    try {
      // An isolated Bun install: the app links `basalt-ui` and the `basalt-config` it declares into the store.
      const store = join(dir, 'node_modules/.store/basalt-ui/node_modules')
      mkdirSync(join(store, 'basalt-ui'), { recursive: true })
      cpSync(realpathSync(join(PKG, 'node_modules/basalt-config')), join(store, 'basalt-config'), {
        recursive: true,
      })
      symlinkSync(join(store, 'basalt-ui'), join(dir, 'node_modules/basalt-ui'))
      symlinkSync(join(store, 'basalt-config'), join(dir, 'node_modules/basalt-config'))
      mkdirSync(join(dir, 'src'))
      writeFileSync(join(dir, 'src/a.ts'), 'export const same = (a: number) => a == 1\n')

      // The generated file minus the rules, plugins and settings that need the basalt JS plugin.
      const text = renderOxlintPreset(
        {
          profile: 'bridge',
          version: '3.0.0',
          roots: {},
          ejected: {},
          managed: {},
          deepRender: [],
          authoredContent: [],
          viewports: [],
          tokens: [],
          rest: {},
        },
        PKG,
      )
      const {
        extends: base,
        options,
        categories,
      } = JSON.parse(text ?? '{}') as Record<string, unknown>
      writeFileSync(
        join(dir, '.oxlintrc.json'),
        JSON.stringify({ extends: base, options, categories }),
      )

      const run = Bun.spawnSync(
        [join(ROOT, 'node_modules/.bin/oxlint'), '--format=json', '-c', '.oxlintrc.json', 'src'],
        { cwd: dir },
      )
      expect(run.stderr.toString()).toBe('')
      const found = (JSON.parse(run.stdout.toString()) as { diagnostics: { code: string }[] })
        .diagnostics
      expect(found.map((d) => d.code)).toContain('eslint(eqeqeq)')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
