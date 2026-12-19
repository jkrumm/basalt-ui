/**
 * Seeded-offender tests for the shipped stylelint preset (static-framework-free P6): one offender per
 * bypass class, each firing its rule, plus clean fixtures that must yield nothing. The runner is the
 * stylelint Node API over the SHIPPED `configs/stylelint.basalt.json`, the file a consumer's `sync`
 * writes, so a drift between renderer and file fails here too.
 */
import { describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import type { ESLint } from 'eslint'
import { Linter } from 'eslint'
import stylelint from 'stylelint'
import { SHIPPED_CONFIG } from './gen'
import preset from './index'
import { renderStylelintConfig, stylelintConfig } from './render'
import { disallowedValueList, FIXED_WIDTH, valueListMessage } from './rules'
import { createPlugin } from '../factory'
import { CLASS_RULES } from '../rules/class/table'

/** True when the class rule's fixed-width form reports `className` at parts. */
const classReports = (className: string): boolean =>
  new Linter()
    .verify(
      `const a = <div className="${className}" />`,
      [
        {
          files: ['**/*.tsx'],
          plugins: { basalt: createPlugin(CLASS_RULES) as unknown as ESLint.Plugin },
          languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
          rules: { 'basalt/tw-off-law': ['error', { profile: 'parts' }] },
        },
      ],
      'input.tsx',
    )
    .some((m) => m.messageId === 'fixed-width')

describe('the width ban agrees with the class rule fixed-width', () => {
  it('reports the same lengths at the threshold, in a module and as an arbitrary class', () => {
    const css = new RegExp(FIXED_WIDTH, 'i')
    for (const length of ['384px', '385px', '420px', '24rem', '25rem', '24.5rem', '1200px']) {
      expect(css.test(length), length).toBe(classReports(`w-[${length}]`))
    }
  })
})

const PKG = resolve(import.meta.dirname, '..', '..', '..')
const FIXTURES = join(PKG, 'test', 'fixtures', 'lint', 'stylelint')

type Finding = { rule: string; text: string }

async function lint(files: string, configFile = SHIPPED_CONFIG): Promise<Map<string, Finding[]>> {
  const { results } = await stylelint.lint({
    files: join(FIXTURES, files),
    configFile,
    allowEmptyInput: false,
  })
  const byFile = new Map<string, Finding[]>()
  for (const r of results) {
    const warnings = [
      ...r.warnings.map((w) => ({ rule: w.rule, text: w.text })),
      ...(r.parseErrors ?? []).map((w) => ({ rule: 'parse-error', text: w.text })),
    ]
    byFile.set(r.source?.slice(FIXTURES.length + 1) ?? '?', warnings)
  }
  return byFile
}

/** Each offender fixture and the rule it must fire. */
const OFFENDERS: [file: string, rule: string][] = [
  ['named-color.css', 'color-named'],
  ['hex.css', 'color-no-hex'],
  ['rgb.css', 'function-disallowed-list'],
  ['oklch.css', 'function-disallowed-list'],
  ['light-dark.css', 'function-disallowed-list'],
  ['color-mix-raw.css', 'declaration-property-value-disallowed-list'],
  ['rem-padding.css', 'declaration-property-value-disallowed-list'],
  ['px-gap.css', 'declaration-property-value-disallowed-list'],
  ['calc-padding.css', 'declaration-property-value-disallowed-list'],
  ['font-size-px.css', 'declaration-property-value-disallowed-list'],
  ['font-shorthand.css', 'declaration-property-value-disallowed-list'],
  ['grid-gap.css', 'declaration-property-value-disallowed-list'],
  ['scroll-margin.css', 'declaration-property-value-disallowed-list'],
  ['inset-px.css', 'declaration-property-value-disallowed-list'],
  ['border-left-brand.css', 'declaration-property-value-disallowed-list'],
  ['background-tint.css', 'declaration-property-value-disallowed-list'],
  ['outline-status.css', 'declaration-property-value-disallowed-list'],
  ['shadow-chart.css', 'declaration-property-value-disallowed-list'],
  ['color-theme-fill.css', 'declaration-property-value-disallowed-list'],
  ['surface-theme-status.css', 'declaration-property-value-disallowed-list'],
  ['grid-template-length.css', 'declaration-property-value-disallowed-list'],
  ['overflow-scroll.css', 'declaration-property-value-disallowed-list'],
  ['raw-radius.css', 'declaration-property-value-allowed-list'],
  ['radius-percent.css', 'declaration-property-value-allowed-list'],
  ['raw-line-height.css', 'declaration-property-value-allowed-list'],
  ['basalt-declaration.css', 'property-disallowed-list'],
  ['theme-color-declared.css', 'property-disallowed-list'],
  ['theme-radius-font-declared.css', 'property-disallowed-list'],
  ['important.css', 'declaration-no-important'],
  ['viewport-media.css', 'media-feature-name-disallowed-list'],
  ['viewport-media-range.css', 'media-feature-name-disallowed-list'],
  ['orientation-media.css', 'media-feature-name-disallowed-list'],
  ['dark-media.css', 'media-feature-name-disallowed-list'],
  ['color-chart-fill.css', 'declaration-property-value-disallowed-list'],
  ['color-status-tint.css', 'declaration-property-value-disallowed-list'],
  ['fixed-width.css', 'declaration-property-value-disallowed-list'],
  ['fixed-min-width.css', 'declaration-property-value-disallowed-list'],
  ['flex-basis.css', 'declaration-property-value-disallowed-list'],
  ['flex-shorthand.css', 'declaration-property-value-disallowed-list'],
  ['grid-track-length.css', 'declaration-property-value-disallowed-list'],
  ['motion-time.css', 'declaration-property-value-disallowed-list'],
  ['motion-bezier.css', 'declaration-property-value-disallowed-list'],
  ['motion-keyword.css', 'declaration-property-value-disallowed-list'],
  ['data-slot.css', 'selector-disallowed-list'],
  ['mantine-class.css', 'selector-disallowed-list'],
  ['data-theme.css', 'selector-disallowed-list'],
  ['dark-class.css', 'selector-disallowed-list'],
  ['dark-class-attr.css', 'selector-disallowed-list'],
  ['custom-media.css', 'at-rule-disallowed-list'],
  ['tailwind-directive.css', 'at-rule-disallowed-list'],
  ['utility.css', 'at-rule-disallowed-list'],
  ['theme.css', 'at-rule-disallowed-list'],
  ['custom-variant.css', 'at-rule-disallowed-list'],
  ['apply.css', 'at-rule-disallowed-list'],
  ['variant-dark.css', 'at-rule-disallowed-list'],
  ['plugin.css', 'at-rule-disallowed-list'],
  ['config.css', 'at-rule-disallowed-list'],
  ['needless-disable.css', '--report-needless-disables'],
  ['reasonless-disable.css', '--report-descriptionless-disables'],
]

describe('seeded offenders', () => {
  it('has a fixture per offender and no orphan', () => {
    const onDisk = readdirSync(join(FIXTURES, 'offenders')).filter((f) => f.endsWith('.css'))
    expect(onDisk.toSorted()).toEqual(OFFENDERS.map(([f]) => f).toSorted())
  })

  for (const [file, rule] of OFFENDERS) {
    it(`${file} fires ${rule}`, async () => {
      const findings = (await lint(`offenders/${file}`)).get(`offenders/${file}`) ?? []
      const text = JSON.stringify(findings)
      expect(findings.length, text).toBeGreaterThan(0)
      // `--report-*` disables surface under the `--report-` pseudo rule name or a plain-text message
      expect(
        findings.some((f) => f.rule === rule || f.text.includes(rule)),
        text,
      ).toBe(true)
    })
  }

  it('a scroll container in app CSS names ui/scroll-area, for every overflow longhand', async () => {
    const root = mkdtempSync(join(tmpdir(), 'basalt-stylelint-scroll-'))
    try {
      const css = [
        'overflow: auto',
        'overflow: scroll',
        'overflow: hidden auto',
        'overflow-x: scroll',
        'overflow-y: auto',
        'overflow-block: auto',
        'overflow-inline: scroll',
      ]
        .map((d, i) => `.c${i} { ${d}; }`)
        .join('\n')
      writeFileSync(join(root, 'app.css'), `${css}\n`)
      const { results } = await stylelint.lint({
        files: join(root, 'app.css'),
        configFile: SHIPPED_CONFIG,
      })
      const warnings = results[0]?.warnings ?? []
      expect(warnings).toHaveLength(7)
      for (const w of warnings) expect(w.text).toContain('ui/scroll-area')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('a style block in an .astro fixture is linted', async () => {
    const findings = (await lint('offenders/page.astro')).get('offenders/page.astro') ?? []
    expect(findings.map((f) => f.rule)).toContain('color-no-hex')
  })

  it('a style block in an .mdx fixture is linted', async () => {
    const findings = (await lint('offenders/page.mdx')).get('offenders/page.mdx') ?? []
    expect(findings.map((f) => f.rule)).toContain('declaration-property-value-disallowed-list')
  })
})

describe('clean fixtures', () => {
  it('yield 0 warnings', async () => {
    const results = await lint('clean/*.{css,astro}')
    expect(results.size).toBeGreaterThanOrEqual(10)
    for (const [file, findings] of results) expect(findings, file).toEqual([])
  })
})

describe('scan coverage', () => {
  it('a scan of 0 files fails', async () => {
    await expect(lint('offenders/does-not-exist/*.css')).rejects.toThrow()
  })
})

describe('messages', () => {
  it('every rule in the preset carries a message', () => {
    for (const [rule, value] of Object.entries(stylelintConfig().rules)) {
      const secondary = Array.isArray(value) ? value[1] : undefined
      const message = (secondary as { message?: string } | undefined)?.message
      expect(typeof message, rule).toBe('string')
      expect(message?.length ?? 0, rule).toBeGreaterThan(20)
    }
  })

  it('a data-slot selector is told to use the component prop, a viewport query the container', async () => {
    const slot = (await lint('offenders/data-slot.css')).get('offenders/data-slot.css') ?? []
    expect(slot[0]?.text).toContain("component's own prop or variant")
    const media = (await lint('offenders/viewport-media.css')).get('offenders/viewport-media.css')
    expect(media?.[0]?.text).toContain('@container')
  })

  it('a theme-attribute or .dark selector is told to use a token, in app CSS only', async () => {
    for (const file of ['data-theme.css', 'dark-class.css']) {
      const found = (await lint(`offenders/${file}`)).get(`offenders/${file}`) ?? []
      expect(found.length, file).toBeGreaterThan(0)
      for (const f of found) expect(f.text, file).toContain('tokens switch per scheme')
    }
  })

  it('an at-rule prints one @, and @theme names the status components', async () => {
    const utility = (await lint('offenders/utility.css')).get('offenders/utility.css') ?? []
    expect(utility[0]?.text).toContain('`@utility`')
    expect(utility[0]?.text).not.toContain('@@')
    const theme = (await lint('offenders/theme.css')).get('offenders/theme.css') ?? []
    expect(theme[0]?.text).toContain('`@theme`')
    expect(theme[0]?.text).toContain('Status, Badge, DeltaBadge')
  })

  it('a @variant dark fork and a @plugin name their fix', async () => {
    const dark = (await lint('offenders/variant-dark.css')).get('offenders/variant-dark.css') ?? []
    expect(dark[0]?.text).toContain('`@variant`')
    expect(dark[0]?.text).toContain('add the token instead of forking')
    const plugin = (await lint('offenders/plugin.css')).get('offenders/plugin.css') ?? []
    expect(plugin[0]?.text).toContain('`@plugin`')
    expect(plugin[0]?.text).toContain('`Prose`')
  })

  it('a fill-only color, a fixed width and a fixed track each fire once, a legal twin none', async () => {
    for (const file of [
      'color-chart-fill.css',
      'color-status-tint.css',
      'fixed-width.css',
      'fixed-min-width.css',
      'flex-basis.css',
      'flex-shorthand.css',
      'grid-track-length.css',
    ]) {
      const found = (await lint(`offenders/${file}`)).get(`offenders/${file}`) ?? []
      expect(found, file).toHaveLength(1)
    }
    const clean = (await lint('clean/size-and-track.css')).get('clean/size-and-track.css')
    expect(clean).toEqual([])
  })

  it('the value list names the fix for each property group', () => {
    const [, options] = stylelintConfig().rules['declaration-property-value-disallowed-list']
    for (const part of [
      'padding, margin, gap',
      'background, border, outline',
      'color-mix',
      'Status or Num tone from parts',
      'size the container, not the child',
      'fr, auto or minmax(0,1fr)',
      'ui/scroll-area',
    ]) {
      expect(options.message).toContain(part)
    }
  })

  it('a report names only the clause of its own property, and spacing names --basalt-rhythm-*', async () => {
    const text = async (file: string): Promise<string> => {
      const [finding] = (await lint(`offenders/${file}`)).get(`offenders/${file}`) ?? []
      return valueListMessage(finding?.text.replace(/\s*\([\w-]+\)$/, '') ?? '')
    }
    const scroll = await text('overflow-scroll.css')
    expect(scroll).toMatch(
      /^Disallowed `overflow-?[a-z]*: [^`]+`\. Overflow auto\|scroll is ui\/scroll-area/,
    )
    expect(scroll).not.toContain('padding')
    const spacing = await text('rem-padding.css')
    expect(spacing).toMatch(/^Disallowed `padding[a-z-]*: [^`]+`\. Padding, margin, gap/)
    expect(spacing).toContain('--basalt-rhythm-*')
    expect(spacing).not.toContain('ui/scroll-area')
    const basis = await text('flex-shorthand.css')
    expect(basis).toBe(
      'Disallowed `flex: 0 0 420px`. Width, min-width and a flex basis above 384px are parent-owned (size the container, not the child).',
    )
  })

  it('names the decoration fix by the value role: status, chart or brand', async () => {
    const text = async (file: string): Promise<string> => {
      const [finding] = (await lint(`offenders/${file}`)).get(`offenders/${file}`) ?? []
      return valueListMessage(finding?.text.replace(/\s*\([\w-]+\)$/, '') ?? '')
    }
    const status = await text('background-tint.css')
    expect(status).toContain('Status, Badge, DeltaBadge or a Num tone')
    expect(status).not.toContain('--basalt-selected')
    expect(await text('outline-status.css')).toContain('Status, Badge, DeltaBadge')
    const chart = await text('shadow-chart.css')
    expect(chart).toContain('chart kind')
    expect(chart).not.toContain('--basalt-selected')
    expect(await text('border-left-brand.css')).toContain('var(--basalt-selected)')
    expect(
      valueListMessage('Disallowed `background: var(--color-warn-tint)`. By property: x.'),
    ).toContain('Status, Badge, DeltaBadge')
  })

  it('leaves another rule and an unparsed report as it is', () => {
    expect(valueListMessage('Never force a style with `!important`.')).toBe(
      'Never force a style with `!important`.',
    )
  })
})

describe('renderStylelintConfig', () => {
  it('the shipped file is the default render (no drift)', () => {
    expect(readFileSync(SHIPPED_CONFIG, 'utf8')).toBe(renderStylelintConfig())
  })

  it('the default export is the config object', () => {
    expect(preset).toEqual(stylelintConfig())
  })

  it('lists tokens[].out in ignoreFiles, and a hex inside that file is then not reported', async () => {
    // A consumer root: the config sits at the root and `ignoreFiles` is relative to it.
    const root = mkdtempSync(join(tmpdir(), 'basalt-stylelint-'))
    try {
      mkdirSync(join(root, 'src', 'styles'), { recursive: true })
      const sheet = readFileSync(join(FIXTURES, 'generated', 'tokens.css'), 'utf8')
      writeFileSync(join(root, 'src', 'styles', 'tokens.css'), sheet)
      writeFileSync(join(root, 'src', 'styles', 'app.css'), sheet)

      const lintRoot = async (ignoreFiles: string[]) => {
        const configFile = join(root, '.stylelintrc.basalt.json')
        const rendered = renderStylelintConfig({ ignoreFiles })
        expect(JSON.parse(rendered).ignoreFiles).toEqual(ignoreFiles)
        writeFileSync(configFile, rendered)
        const { results } = await stylelint.lint({
          files: join(root, 'src/styles/*.css'),
          configFile,
          cwd: root,
        })
        return new Map(
          results.map((r) => [basename(r.source ?? ''), r.warnings.map((w) => w.rule)]),
        )
      }

      const open = await lintRoot([])
      expect(open.get('tokens.css')).toContain('color-no-hex')

      const ignored = await lintRoot(['src/styles/tokens.css'])
      expect(ignored.get('tokens.css') ?? []).toEqual([])
      expect(ignored.get('app.css')).toContain('color-no-hex')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

const scrollOf = (value: unknown): boolean => JSON.stringify(value).includes('overflow')

describe('scroll ban per root', () => {
  const OVERRIDE = 'declaration-property-value-disallowed-list'

  it('with no options the ban holds everywhere', () => {
    const config = stylelintConfig()
    expect(scrollOf(config.rules[OVERRIDE])).toBe(true)
    expect(config.overrides).toHaveLength(1)
  })

  it('a scroll-free base drops the fixed-width ban with it, as fixed-width is parts-only', () => {
    const bridge = JSON.stringify(
      stylelintConfig({ scroll: { base: false, roots: {} } }).rules[OVERRIDE],
    )
    expect(bridge).not.toContain('width')
    expect(bridge).toContain('grid-template')
    expect(JSON.stringify(stylelintConfig().rules[OVERRIDE])).toContain('size the container')
  })

  it('a scroll-free base drops the entry and its message, and a parts root turns it back on', async () => {
    const config = stylelintConfig({
      scroll: { base: false, roots: { 'apps/web': true, '.': false } },
    })
    expect(scrollOf(config.rules[OVERRIDE])).toBe(false)
    expect(JSON.stringify(config.rules[OVERRIDE])).not.toContain('scroll-area')
    const root = mkdtempSync(join(tmpdir(), 'basalt-stylelint-roots-'))
    try {
      mkdirSync(join(root, 'apps/web'), { recursive: true })
      mkdirSync(join(root, 'site'), { recursive: true })
      for (const dir of ['apps/web', 'site']) {
        writeFileSync(join(root, dir, 'a.css'), 'pre { overflow-x: auto; }\n')
      }
      const configFile = join(root, '.stylelintrc.basalt.json')
      writeFileSync(configFile, JSON.stringify(config))
      const { results } = await stylelint.lint({
        files: join(root, '**/*.css'),
        configFile,
        cwd: root,
      })
      const bySource = new Map(results.map((r) => [r.source?.slice(root.length + 1), r.warnings]))
      expect(bySource.get('site/a.css')).toEqual([])
      expect(
        bySource
          .get('apps/web/a.css')
          ?.map((w) => w.text)
          .join(),
      ).toContain('ui/scroll-area')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('a scroll-full base gets an override only for a root that opts out; a nested root that agrees with it gets none', () => {
    const config = stylelintConfig({
      scroll: { base: true, roots: { 'a/b': false, a: false, c: true } },
    })
    expect(config.overrides.slice(1).map((o) => o.files)).toEqual([['a/**']])
  })

  it('a root nested in a differing root gets its own override even when it equals the base', () => {
    const inherited = stylelintConfig({ scroll: { base: true, roots: { '.': false, src: true } } })
    expect(inherited.overrides.slice(1).map((o) => o.files)).toEqual([['**'], ['src/**']])
    const mirrored = stylelintConfig({
      scroll: { base: false, roots: { a: true, 'a/b': false } },
    })
    expect(mirrored.overrides.slice(1).map((o) => o.files)).toEqual([['a/**'], ['a/b/**']])
    const same = stylelintConfig({ scroll: { base: true, roots: { a: true, 'a/b': true } } })
    expect(same.overrides).toHaveLength(1)
  })
})

describe('a bespoke directory', () => {
  it('paints a surface with status tokens and sizes a track, and keeps every color a token', async () => {
    const root = mkdtempSync(join(tmpdir(), 'basalt-stylelint-bespoke-'))
    try {
      const sheet =
        '.felt { background: var(--basalt-good); outline: 1px solid var(--basalt-brand); grid-template-columns: 80px 1fr; }\n.hex { background: #060; }\n'
      for (const dir of ['src/table', 'src/app']) {
        mkdirSync(join(root, dir), { recursive: true })
        writeFileSync(join(root, dir, 'a.css'), sheet)
      }
      const configFile = join(root, '.stylelintrc.basalt.json')
      writeFileSync(configFile, JSON.stringify(stylelintConfig({ bespoke: ['./src/table/'] })))
      const { results } = await stylelint.lint({
        files: join(root, '**/*.css'),
        configFile,
        cwd: root,
      })
      const rules = new Map(
        results.map((r) => [
          r.source?.slice(root.length + 1),
          r.warnings.map((w) => w.rule).toSorted(),
        ]),
      )
      expect(rules.get('src/table/a.css')).toEqual(['color-no-hex'])
      const mixed = (bespoke: boolean): string =>
        valueListMessage(
          `Disallowed \`background: color-mix(in srgb, var(--basalt-good) 40%, white)\`. ${disallowedValueList(true, bespoke)[1].message}`,
        )
      expect(mixed(true)).not.toContain('status color')
      expect(mixed(false)).toContain('status color')
      expect(rules.get('src/app/a.css')?.length).toBeGreaterThan(3)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

const lintCss = async (code: string): Promise<[string, string][]> => {
  const { results } = await stylelint.lint({
    code,
    codeFilename: join(process.cwd(), 'src/a.css'),
    configFile: SHIPPED_CONFIG,
  })
  return (results[0]?.warnings ?? []).map((w) => [w.rule, w.text])
}

describe('a safe-area inset is no ladder step', () => {
  it('lets the env() forms the clause names through', async () => {
    const sheet = [
      '.a { padding-top: env(safe-area-inset-top, 0px); }',
      '.b { padding-top: env(safe-area-inset-top); }',
      '.c { padding-bottom: max(env(safe-area-inset-bottom), calc(var(--basalt-space) * 4)); }',
      '.d { padding-bottom: calc(env(safe-area-inset-bottom) + var(--basalt-space) * 4); }',
      '.e { margin-top: calc(var(--basalt-space) * 2 + env(safe-area-inset-top)); }',
    ]
    expect(await lintCss(sheet.join('\n'))).toEqual([])
  })

  it('still refuses a raw length, a non-zero fallback and a scaled inset', async () => {
    const sheet = [
      '.a { padding-top: 12px; }',
      '.b { padding-top: env(safe-area-inset-top, 12px); }',
      '.c { padding-top: calc(env(safe-area-inset-top) + 12px); }',
      '.d { padding-top: calc(env(safe-area-inset-top) * 2); }',
    ]
    const found = await lintCss(sheet.join('\n'))
    expect(found.map(([rule]) => rule)).toEqual(
      Array(4).fill('declaration-property-value-disallowed-list'),
    )
    for (const [, text] of found) expect(text).toContain('env(safe-area-inset-*)')
  })
})

describe('a game surface in a bespoke directory', () => {
  // the reproduction of the report: two own tokens mixed with a basalt one, a placed rail, a layered shadow
  const sheet = [
    '.table { --paper: color-mix(in srgb, var(--fpp-card-face) 12%, var(--basalt-on-brand)); }',
    '.back { --edge: color-mix(in oklab, var(--fpp-felt) 40%, var(--fpp-card-back)); }',
    '.rail { position: absolute; top: 12px; inset-inline-start: calc(50% - 40px); }',
    '.card { box-shadow: 0 1px 0 var(--fpp-card-back), 0 8px 24px color-mix(in oklab, var(--basalt-ink) 20%, transparent); }',
  ]
  const literal = [
    '.a { --paper: color-mix(in srgb, var(--fpp-card-face) 12%, white); }',
    '.b { --paper: color-mix(in srgb, var(--fpp-card-face, #fff) 12%, transparent); }',
    '.c { box-shadow: 0 8px 24px #000; }',
    '.d { box-shadow: 0 8px 24px rgb(0 0 0 / 20%); }',
    '.e { box-shadow: 0 8px 24px black; }',
    '.f { padding: 13px; }',
    '.g { border-radius: 13px; }',
  ]

  const lint = async (code: string, codeFilename: string): Promise<[number, string][]> => {
    const { results } = await stylelint.lint({
      code,
      codeFilename,
      config: stylelintConfig({
        bespoke: ['arena/entries'],
        scroll: { base: true, roots: { 'arena/entries': false } },
      }),
    })
    return (results[0]?.warnings ?? []).map((w) => [w.line, w.rule])
  }

  it('mixes own tokens, places by the inset and layers a token shadow', async () => {
    expect(await lint(sheet.join('\n'), join(process.cwd(), 'arena/entries/a.css'))).toEqual([])
  })

  it('keeps every one of them out of an app directory', async () => {
    const found = await lint(sheet.join('\n'), join(process.cwd(), 'src/a.css'))
    expect([...new Set(found.map(([line]) => line))].toSorted()).toEqual([1, 2, 3, 4])
  })

  it('still rejects a literal color, an off-ladder padding and a raw radius', async () => {
    const found = await lint(literal.join('\n'), join(process.cwd(), 'arena/entries/a.css'))
    expect([...new Set(found.map(([line]) => line))].toSorted()).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('reports the bespoke clause of a bad mix', () => {
    const message = valueListMessage(
      `Disallowed \`color: color-mix(in srgb, red 40%, transparent)\`. ${disallowedValueList(false, true)[1].message}`,
    )
    expect(message).toContain('in a bespoke directory')
    expect(message).not.toContain('--basalt tokens or transparent')
  })
})

describe('an editor in a bespoke directory', () => {
  const lint = async (code: string, codeFilename: string): Promise<[number, string][]> => {
    const { results } = await stylelint.lint({
      code,
      codeFilename,
      config: stylelintConfig({ bespoke: ['./src/features/draw/'] }),
    })
    return (results[0]?.warnings ?? []).map((w) => [w.line, w.rule])
  }

  it("an editor's own selector in a bespoke directory", async () => {
    const own = join(process.cwd(), 'src/features/draw/theme.css')
    expect(await lint('.excalidraw { --color-primary: var(--basalt-brand); }', own)).toEqual([])
    expect(await lint('.excalidraw .bad { background: #060; }', own)).toEqual([[1, 'color-no-hex']])
    expect(await lint('.excalidraw { --basalt-brand: var(--basalt-ink); }', own)).toEqual([
      [1, 'property-disallowed-list'],
    ])
  })
})
