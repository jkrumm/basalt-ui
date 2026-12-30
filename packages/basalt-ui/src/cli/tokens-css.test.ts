/**
 * `basalt-ui tokens:css` — the install-free path to the v3 token system.
 *
 * The command holds no emission logic of its own: the sheet it prints is what `emitTokensCss`
 * returns and the JSON is what `emitJsonText` returns for the same options, so a consumer who ran
 * the CLI and one who imported the emitters see one design system. What the CLI adds is flag
 * handling, the `--extra` app sheet, and `--check`. See `./toolchain-wiring.test.ts`
 * for the framing's guard tests.
 */
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { GENERATED_HEADER_LINE, emitAccentsCss, emitTokensCss, tokenNames } from '../tokens/emit'
import { emitDtcgFiles } from '../tokens/emit-dtcg'
import { emitJsonText } from '../tokens/emit-json'
import { normalizeColorFunctions, run, tokensCss } from './index'

let dir: string

beforeEach(() => {
  dir = mkdtempSync(resolve(tmpdir(), 'basalt-tokens-css-'))
  writeFileSync(resolve(dir, 'package.json'), JSON.stringify({ name: 'fixture' }))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

/** Run `fn` with console output captured; returns what it returned and everything it logged. */
function capture<T>(fn: () => T): { value: T; log: string } {
  const { log: originalLog, error: originalError } = console
  let log = ''
  const sink = (...args: unknown[]) => {
    log += `${args.join(' ')}\n`
  }
  console.log = sink
  console.error = sink
  try {
    return { value: fn(), log }
  } finally {
    console.log = originalLog
    console.error = originalError
  }
}

const read = (name: string): string => readFileSync(resolve(dir, name), 'utf8')

/** Run the command with `--out`, returning the written file. */
function emit(flags: string[], out = 'out.css'): string {
  expect(tokensCss([...flags, '--out', out], dir)).toBe(0)
  return read(out)
}

/** The emitted file minus the two-line generated header. */
const body = (flags: string[], out = 'out.css'): string =>
  emit(flags, out).split('\n').slice(2).join('\n')

/** What the emitter returns for the same options, minus its own header. */
const expected = (options: Parameters<typeof emitTokensCss>[0]): string =>
  normalizeColorFunctions(emitTokensCss(options)).split('\n').slice(2).join('\n')

const VERSION = readVersion()
function readVersion(): string {
  return JSON.parse(readFileSync(resolve(import.meta.dir, '../../package.json'), 'utf8')).version
}

describe('tokens:css', () => {
  it('records no --out path, so a --check from another directory agrees with the file', () => {
    const header = emit([], 'nested/tokens.css').split('\n')[1]
    expect(header).toBe(`/* basalt-ui ${VERSION} — \`basalt-ui tokens:css\` */`)
    const { value, log } = capture(() =>
      tokensCss(['--check', '--out', 'tokens.css'], resolve(dir, 'nested')),
    )
    expect(value).toBe(0)
    expect(log).toContain('is up to date')
  })

  it('with no flags emits exactly what emitTokensCss() returns, under the header', () => {
    expect(body([])).toBe(expected({ version: VERSION }))
  })

  it('--accent, --neutral and --vibrancy retune the emit', () => {
    const flags = ['--accent', '#0f8a7e', '--neutral', 'stone', '--vibrancy', '2']
    expect(body(flags)).toBe(
      expected({ version: VERSION, config: { accent: '#0f8a7e', neutral: 'stone', vibrancy: 2 } }),
    )
  })

  it('--surfaces bright retunes the surfaces, and default emits the stock sheet', () => {
    expect(body(['--surfaces', 'bright'])).toBe(
      expected({ version: VERSION, config: { surfaces: 'bright' } }),
    )
    expect(body(['--surfaces', 'bright'])).toContain('--basalt-inset: #f1f1f5;')
    const stock = body(['--surfaces', 'default']).split('\n').slice(2)
    expect(stock).toEqual(body([]).split('\n').slice(2))
  })

  it('the command line takes --surfaces and records it in the header', () => {
    const { value } = capture(() =>
      run(['tokens:css', '--surfaces', 'bright', '--out', 'bright.css'], dir),
    )
    expect(value).toBe(0)
    expect(read('bright.css')).toContain('tokens:css --surfaces bright')
    expect(read('bright.css')).toContain('--basalt-inset: #f1f1f5;')
  })

  it('--vibrancy takes a negative level in the = form', () => {
    expect(body(['--vibrancy=-2'])).toBe(expected({ version: VERSION, config: { vibrancy: -2 } }))
  })

  it('--selector emits a tenant sheet of the roles that differ', () => {
    const selector = ":root[data-tenant='teal']"
    const css = body(['--accent', '#0f8a7e', '--selector', selector])
    expect(css).toBe(expected({ version: VERSION, config: { accent: '#0f8a7e' }, selector }))
    expect(css).toContain(`${selector}[data-theme='dark']`)
    expect(css).not.toContain('--basalt-canvas')
  })

  it('a --selector that is not :root[…] exits 1 and writes nothing', () => {
    const { value, log } = capture(() =>
      tokensCss(['--selector', '.tenant', '--out', 'out.css'], dir),
    )
    expect(value).toBe(1)
    expect(log).toContain(':root[')
    expect(existsSync(resolve(dir, 'out.css'))).toBe(false)
  })

  it('creates the parent directory of --out', () => {
    expect(emit([], 'nested/deep/tokens.css')).toContain(':root')
  })

  it.each([
    [['--accent', 'blue'], '--accent'],
    [['--neutral', 'warm'], '--neutral'],
    [['--vibrancy', '9'], '--vibrancy'],
    [['--vibrancy', '1.5'], '--vibrancy'],
    [['--surfaces', 'white'], '--surfaces'],
    [['--format', 'yaml'], '--format'],
    [['--accent'], '--accent needs a value'],
  ])('rejects %j, naming %s', (flags, named) => {
    const { value, log } = capture(() => tokensCss([...flags, '--out', 'out.css'], dir))
    expect(value).toBe(1)
    expect(log).toContain(named)
    expect(existsSync(resolve(dir, 'out.css'))).toBe(false)
  })

  it('rejects the removed --no-legacy-aliases flag, naming it', () => {
    const { value, log } = capture(() =>
      run(['tokens:css', '--no-legacy-aliases', '--out', 'out.css'], dir),
    )
    expect(value).toBe(1)
    expect(log).toContain('--no-legacy-aliases')
    expect(existsSync(resolve(dir, 'out.css'))).toBe(false)
  })

  it('`--help` short-circuits before the command runs — no file written', () => {
    const { value, log } = capture(() => run(['tokens:css', '--out', 'out.css', '--help'], dir))
    expect(value).toBe(0)
    expect(log).toContain('Usage: basalt')
    expect(readdirSync(dir)).toEqual(['package.json'])
  })
})

/** Every `var(--basalt-*)` in the sheet names a token the sheet declares. */
const dangling = (css: string): string[] =>
  [...css.matchAll(/var\((--basalt-[\w-]+)/g)]
    .map(([, name = '']) => name)
    .filter((name) => !css.includes(`${name}:`))

const declared = (css: string): string[] => [
  ...new Set([...css.matchAll(/^\s*(--basalt-[\w-]+):/gm)].map(([, name = '']) => name)),
]
const bare = (name: string): string => name.slice('--basalt-'.length)

describe('tokens:css --pick', () => {
  it('emits the named tokens and what they reference, in light, dark and OS-dark blocks', () => {
    const css = emit(['--pick', 'canvas,hairline,radius-card'])
    expect(declared(css).toSorted()).toEqual([
      '--basalt-canvas',
      '--basalt-hairline',
      '--basalt-ink',
      '--basalt-radius-card',
    ])
    expect(css).toContain(":root[data-theme='dark'] {")
    expect(css).toContain('@media (prefers-color-scheme: dark)')
    expect(css).toContain('color-scheme: light;')
    expect(css).not.toMatch(/\{\s*\}/)
  })

  it('leaves no dangling reference, whatever the token', () => {
    const all = declared(emit([]))
    expect(all.length).toBeGreaterThan(70)
    for (const name of all) {
      const css = emit(['--pick', bare(name)])
      expect(declared(css)).toContain(name)
      expect(dangling(css)).toEqual([])
      expect(css).not.toMatch(/\{\s*\}/)
    }
  })

  it('with every name emits the full sheet', () => {
    expect(body(['--pick', declared(emit([])).map(bare).join(',')])).toBe(body([]))
  })

  it('the emitter refuses pick on a tenant sheet instead of ignoring it', () => {
    const options = { version: VERSION, selector: ':root[data-x]', pick: ['ink'] }
    expect(() => emitTokensCss(options)).toThrow('pick')
  })

  it('passes the CLI flag schema', () => {
    const { value } = capture(() => run(['tokens:css', '--pick', 'ink', '--out', 'out.css'], dir))
    expect(value).toBe(0)
    expect(read('out.css')).toContain('--basalt-ink:')
  })

  it.each([
    [['--extra', 'basalt.tokens.ts', '--pick', 'ink'], '--pick'],
    [['--pick', 'canvas,nope'], 'nope'],
    [['--pick', ','], '--pick'],
    [['--pick', 'ink', '--format', 'json'], '--pick'],
    [['--pick', 'ink', '--accents', 'teal'], '--pick'],
    [['--pick', 'ink', '--selector', ':root[data-x]'], '--pick'],
  ])('rejects %j, naming %s', (flags, named) => {
    const { value, log } = capture(() => tokensCss([...flags, '--out', 'out.css'], dir))
    expect(value).toBe(1)
    expect(log).toContain(named)
    expect(existsSync(resolve(dir, 'out.css'))).toBe(false)
  })
})

describe('tokens:css — the 2.x flags are gone', () => {
  const removed: [string, string[]][] = [
    ['--only', ['--only', 'core']],
    ['--selector-attribute', ['--selector-attribute', 'data-theme']],
    ['--selector-class', ['--selector-class', 'dark']],
    ['--light-class', ['--light-class', 'light']],
    ['--dark-value', ['--dark-value', 'night']],
    ['--light-value', ['--light-value', 'day']],
    ['--default-scheme', ['--default-scheme', 'light']],
    ['--media-fallback', ['--media-fallback']],
  ]

  it.each(removed)('%s exits 1 naming --selector, through the CLI', (flag, args) => {
    const { value, log } = capture(() => run(['tokens:css', ...args, '--out', 'out.css'], dir))
    expect(value).toBe(1)
    expect(log).toContain(flag)
    expect(log).toContain('--selector')
    expect(existsSync(resolve(dir, 'out.css'))).toBe(false)
  })

  it.each(removed)('%s exits 1 naming --selector, called directly', (flag, args) => {
    const { value, log } = capture(() => tokensCss([...args, '--out', 'out.css'], dir))
    expect(value).toBe(1)
    expect(log).toContain(flag)
    expect(log).toContain('--selector')
  })

  it.each(['--radius', '--density', '--brightness'])('%s was never a flag: exit 1', (flag) => {
    const { value, log } = capture(() => run(['tokens:css', flag, '2', '--out', 'out.css'], dir))
    expect(value).toBe(1)
    expect(log).toContain(flag)
    expect(existsSync(resolve(dir, 'out.css'))).toBe(false)
  })
})

describe('tokens:css --format json', () => {
  it('writes what emitJsonText returns, under its own provenance', () => {
    const text = emit(['--format', 'json'], 'tokens.json')
    const parsed = JSON.parse(text)
    expect(parsed.$provenance).toBe(`basalt-ui ${VERSION} — \`basalt-ui tokens:css --format json\``)
    expect(text).toBe(
      emitJsonText({
        version: VERSION,
        command: 'basalt-ui tokens:css --format json',
      }),
    )
    expect(parsed.schemes.light['chart-1']).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('takes the retune flags', () => {
    const text = emit(['--format', 'json', '--accent', '#0f8a7e'], 'tokens.json')
    expect(JSON.parse(text).schemes.light.brand).not.toBe(
      JSON.parse(emit(['--format', 'json'], 'default.json')).schemes.light.brand,
    )
  })

  it('refuses --selector, which only a stylesheet has', () => {
    expect(
      capture(() =>
        tokensCss(['--format', 'json', '--selector', ':root[x]', '--out', 'o.json'], dir),
      ).value,
    ).toBe(1)
  })

  it('--check passes on the file just written and fails on one changed byte', () => {
    emit(['--format', 'json'], 'tokens.json')
    expect(
      capture(() => tokensCss(['--format', 'json', '--check', '--out', 'tokens.json'], dir)).value,
    ).toBe(0)
    writeFileSync(
      resolve(dir, 'tokens.json'),
      read('tokens.json').replace(
        /("canvas": "#)(.)/,
        (_, head: string, first: string) => head + (first === '0' ? '1' : '0'),
      ),
    )
    const { value, log } = capture(() =>
      tokensCss(['--format', 'json', '--check', '--out', 'tokens.json'], dir),
    )
    expect(value).toBe(1)
    expect(log).toContain('differs from what')
  })
})

describe('tokens:css --format dtcg', () => {
  const NAMES = [
    'basalt.resolver.json',
    'dark-contrast.tokens.json',
    'dark.tokens.json',
    'light-contrast.tokens.json',
    'light.tokens.json',
    'scalars.tokens.json',
  ]

  it('writes the files into --out, as emitDtcgFiles returns them', () => {
    expect(capture(() => tokensCss(['--format', 'dtcg', '--out', 'dtcg'], dir)).value).toBe(0)
    expect(readdirSync(resolve(dir, 'dtcg')).sort()).toEqual(NAMES)
    for (const { name, content } of emitDtcgFiles({
      version: VERSION,
      command: 'basalt-ui tokens:css --format dtcg',
    }))
      expect(read(`dtcg/${name}`)).toBe(content)
    expect(Object.keys(JSON.parse(read('dtcg/light.tokens.json')).accent)).toHaveLength(5)
  })

  it('takes the retune flags', () => {
    capture(() => tokensCss(['--format', 'dtcg', '--accent', '#0f8a7e', '--out', 'teal'], dir))
    capture(() => tokensCss(['--format', 'dtcg', '--out', 'stock'], dir))
    expect(read('teal/light.tokens.json')).not.toBe(read('stock/light.tokens.json'))
    expect(read('teal/scalars.tokens.json').split('\n').slice(8)).toEqual(
      read('stock/scalars.tokens.json').split('\n').slice(8),
    )
  })

  it.each([
    [['--format', 'dtcg'], '--out'],
    [['--format', 'dtcg', '--selector', ':root[x]', '--out', 'd'], '--selector'],
    [['--format', 'dtcg', '--accents', 'teal', '--out', 'd'], '--accents'],
    [['--format', 'dtcg', '--pick', 'ink', '--out', 'd'], '--pick'],
  ])('rejects %j, naming %s, and writes nothing', (flags, named) => {
    const { value, log } = capture(() => tokensCss(flags, dir))
    expect(value).toBe(1)
    expect(log).toContain(named)
    expect(existsSync(resolve(dir, 'd'))).toBe(false)
  })

  it('--check passes on the files just written and fails on one changed byte or a missing file', () => {
    const args = ['--format', 'dtcg', '--check', '--out', 'dtcg']
    capture(() => tokensCss(['--format', 'dtcg', '--out', 'dtcg'], dir))
    expect(capture(() => tokensCss(args, dir)).value).toBe(0)
    writeFileSync(resolve(dir, 'dtcg/dark.tokens.json'), read('dtcg/dark.tokens.json') + ' ')
    const { value, log } = capture(() => tokensCss(args, dir))
    expect(value).toBe(1)
    expect(log).toContain('dark.tokens.json')
    rmSync(resolve(dir, 'dtcg/scalars.tokens.json'))
    expect(capture(() => tokensCss(args, dir)).log).toContain('scalars.tokens.json does not exist')
  })
})

describe('tokens:css --extra', () => {
  const FILE = 'basalt.tokens.ts'
  const SERIES = {
    hrv: { hue: 'blue' },
    hrvWeekly: { hue: 'blue', light: 3, dark: 4 },
    raw: { light: '#112233', dark: '#ddeeff' },
  }
  const VARS = {
    optimalZone: 'color-mix(in srgb, var(--basalt-good) 10%, transparent)',
    hillshadeShadow: 'rgb(0 0 0)',
  }

  const write = (data: unknown, name = FILE): void => {
    writeFileSync(resolve(dir, name), `export default ${JSON.stringify(data)}\n`)
  }
  const extra = (out = 'app-tokens.css') => ['--extra', FILE, '--out', out]

  it('emits per-scheme pairs and vars once on :root, and no .d.ts', () => {
    write({ series: { usage: SERIES }, vars: VARS })
    expect(tokensCss(extra(), dir)).toBe(0)
    const css = read('app-tokens.css')
    // Pairs once per scheme: light on :root, dark behind the attribute and again in the OS fallback.
    expect(css).toContain('--basalt-usage-hrv: #38bdf8;')
    expect(css).toContain('--basalt-usage-hrv: #0284c7;')
    expect(css).toContain('--basalt-usage-hrvWeekly: #38bdf8;')
    expect(css).toContain('--basalt-usage-raw: #112233;')
    expect(css).toContain('--basalt-usage-raw: #ddeeff;')
    expect(css.match(/--basalt-optimalZone:/g)).toHaveLength(1)
    expect(css).toContain(
      ':root {\n  --basalt-optimalZone: color-mix(in srgb, var(--basalt-good) 10%, transparent);',
    )
    // No register augmentation: a chart reads the pair from the series file itself.
    expect(existsSync(resolve(dir, 'app-tokens.css.d.ts'))).toBe(false)
  })

  it('emits a text-safe ink beside every series color, and refuses a key that spells one', () => {
    write({ series: { usage: SERIES } })
    expect(tokensCss(extra(), dir)).toBe(0)
    const css = read('app-tokens.css')
    // Already 4.5:1 as text, so the ink is the color; the ramp's blue is not, so its ink is walked.
    expect(css).toContain('--basalt-usage-raw-ink: #112233;')
    expect(css).toContain('--basalt-usage-raw-ink: #ddeeff;')
    expect(css).toMatch(/--basalt-usage-hrv-ink: #[0-9a-f]{6};/)
    expect(css).not.toContain('--basalt-usage-hrv-ink: #0284c7;')

    write({ series: { usage: { hrv: SERIES.hrv, 'hrv-ink': SERIES.raw } } })
    const { value, log } = capture(() => tokensCss(extra(), dir))
    expect(value).toBe(1)
    expect(log).toContain('--basalt-usage-hrv-ink')
  })

  it('emits fonts as the three --basalt-font-* names on :root, beside series and vars', () => {
    write({
      series: { usage: SERIES },
      fonts: { sans: "'Instrument Sans', sans-serif", mono: 'JetBrains Mono, monospace' },
    })
    expect(tokensCss(extra(), dir)).toBe(0)
    const css = read('app-tokens.css')
    expect(css).toContain(
      ":root {\n  --basalt-font-sans: 'Instrument Sans', sans-serif;\n  --basalt-font-mono: JetBrains Mono, monospace;\n}\n",
    )
    expect(css).not.toContain('--basalt-font-head')
    expect(css).toContain('--basalt-usage-hrv: #38bdf8;')
  })

  it('takes the added word space off a head face of the app', () => {
    write({ fonts: { head: "'Nunito Sans', sans-serif" } })
    expect(tokensCss(extra(), dir)).toBe(0)
    expect(read('app-tokens.css')).toContain('--basalt-font-head-word-space: 0em;')
    write({ fonts: { sans: "'Nunito Sans', sans-serif" } })
    expect(tokensCss(extra(), dir)).toBe(0)
    expect(read('app-tokens.css')).not.toContain('--basalt-font-head-word-space')
  })

  it('emits a fonts-only file, and a check agrees with it', () => {
    write({ fonts: { head: 'Poppins, sans-serif' } })
    expect(tokensCss(extra(), dir)).toBe(0)
    expect(read('app-tokens.css')).toMatch(
      /\n:root:root \{\n  --basalt-font-head: Poppins, sans-serif;\n  --basalt-font-head-word-space: 0em;\n\}\n$/,
    )
    expect(tokensCss([...extra(), '--check'], dir)).toBe(0)
  })

  it.each([
    [{ fonts: { serif: 'Georgia' } }, 'the slots are sans, head, mono'],
    [{ fonts: { sans: '' } }, 'font-family stack string'],
    [{ fonts: { sans: 'Inter; } body { color: red' } }, 'Invalid fonts.sans'],
    [{ fonts: 'Inter' }, 'must be { sans?, head?, mono? }'],
  ])('%j exits 1 with %s', (data, message) => {
    write(data)
    const { value, log } = capture(() => tokensCss(extra(), dir))
    expect(value).toBe(1)
    expect(log).toContain(message)
  })

  it('writes the two-line provenance header', () => {
    write({ series: { usage: SERIES } })
    tokensCss(extra(), dir)
    const [line1, line2] = read('app-tokens.css').split('\n')
    expect(line1).toBe(GENERATED_HEADER_LINE)
    expect(line2).toBe(`/* basalt-ui ${VERSION} — \`basalt-ui tokens:css --extra <file>\` */`)
  })

  it('records the --extra path as a placeholder, so a check from another directory agrees', () => {
    write({ series: { usage: SERIES } })
    expect(tokensCss(['--extra', FILE, '--out', 'nested/app-tokens.css'], dir)).toBe(0)
    const { value, log } = capture(() =>
      tokensCss(
        ['--extra', `../${FILE}`, '--out', 'app-tokens.css', '--check'],
        resolve(dir, 'nested'),
      ),
    )
    expect(value).toBe(0)
    expect(log).toContain('is up to date')
  })

  it('uses the scheme selectors of the stock sheet', () => {
    write({ series: { usage: SERIES } })
    tokensCss(extra(), dir)
    const stock = emitTokensCss({ version: VERSION })
    for (const selector of [
      ":root,\n:root[data-theme='light'] {",
      ":root[data-theme='dark'] {",
      ':root:not([data-theme]) {',
    ]) {
      expect(read('app-tokens.css')).toContain(selector)
      expect(stock).toContain(selector)
    }
  })

  describe('--check', () => {
    const check = () => capture(() => tokensCss([...extra(), '--check'], dir))

    it('passes on the files just written', () => {
      write({ series: { usage: SERIES }, vars: VARS })
      tokensCss(extra(), dir)
      expect(check().value).toBe(0)
    })

    it('exits 1 on one changed byte in the sheet', () => {
      write({ series: { usage: SERIES }, vars: VARS })
      tokensCss(extra(), dir)
      writeFileSync(
        resolve(dir, 'app-tokens.css'),
        read('app-tokens.css').replace('#112233', '#112234'),
      )
      const { value, log } = check()
      expect(value).toBe(1)
      expect(log).toContain('app-tokens.css differs')
    })

    it('exits 1 when the source moved and the files did not', () => {
      write({ series: { usage: SERIES } })
      tokensCss(extra(), dir)
      write({ series: { usage: { ...SERIES, hrv: { hue: 'red' } } } })
      expect(check().value).toBe(1)
    })
  })

  describe('refusals', () => {
    const refuse = (data: unknown) => {
      write(data)
      const result = capture(() => tokensCss(extra(), dir))
      expect(existsSync(resolve(dir, 'app-tokens.css'))).toBe(false)
      return result
    }

    it('a group colliding with a package name exits 1', () => {
      const { value, log } = refuse({ series: { chart: { 1: { hue: 'blue' } } } })
      expect(value).toBe(1)
      expect(log).toContain('--basalt-chart-1')
      expect(log).toContain('basalt-ui name')
    })

    it('a var colliding with a package name exits 1', () => {
      const { value, log } = refuse({ vars: { canvas: '#000' } })
      expect(value).toBe(1)
      expect(log).toContain('--basalt-canvas')
    })

    it('a vars value reading --basalt-good-solid exits 1 and names --basalt-good', () => {
      const { value, log } = refuse({
        vars: { zone: 'color-mix(in srgb, var(--basalt-good-solid) 10%, transparent)' },
      })
      expect(value).toBe(1)
      expect(log).toContain('--basalt-good-solid')
      expect(log).toContain('did you mean --basalt-good?')
    })

    it('a vars value may read a name declared in the same file', () => {
      write({ series: { usage: SERIES }, vars: { zone: 'var(--basalt-usage-hrv)' } })
      expect(tokensCss(extra(), dir)).toBe(0)
    })

    it('a vars value reading a typo of a package name suggests the nearest one', () => {
      const { log } = refuse({ vars: { zone: 'var(--basalt-brandfill)' } })
      expect(log).toContain('did you mean --basalt-brand-fill?')
    })

    it.each([
      [{ series: { usage: { x: { hue: 'magenta' } } } }, 'hue must be one of'],
      [{ series: { usage: { x: { hue: 'blue', light: 7 } } } }, 'ramp step 0..4'],
      [{ series: { usage: { x: { light: 'red', dark: 'blue' } } } }, 'light and dark as #hex'],
      [{ series: { usage: { x: { hue: 'blue', tone: 1 } } } }, 'unknown keys'],
      [{ extras: {} }, 'unknown keys'],
      [{ vars: { 'bad name': 'x' } }, 'must match'],
    ])('%j exits 1 with %s', (data, message) => {
      const { value, log } = refuse(data)
      expect(value).toBe(1)
      expect(log).toContain(message)
    })
  })

  it('needs --out, since the app sheet is a committed file', () => {
    write({ series: {} })
    const { value, log } = capture(() => tokensCss(['--extra', FILE], dir))
    expect(value).toBe(1)
    expect(log).toContain('--out')
  })

  it('does not mix with the retune flags of the basalt-ui sheet', () => {
    write({ series: {} })
    const { value, log } = capture(() => tokensCss([...extra(), '--accent', '#0f8a7e'], dir))
    expect(value).toBe(1)
    expect(log).toContain('--accent')
  })

  it('a missing file exits 1 naming it', () => {
    const { value, log } = capture(() => tokensCss(extra(), dir))
    expect(value).toBe(1)
    expect(log).toContain(FILE)
  })

  it('never reuses a basalt-ui name: every emitted name is outside the package list', () => {
    write({ series: { usage: SERIES }, vars: VARS })
    tokensCss(extra(), dir)
    const emitted = [...read('app-tokens.css').matchAll(/(--basalt-[\w-]+):/g)].map((m) => m[1]!)
    const names = new Set(tokenNames())
    expect(emitted.length).toBeGreaterThan(0)
    for (const name of emitted) expect(names.has(name)).toBe(false)
  })
})

/**
 * `--check` gates the emitted content byte for byte, INCLUDING the `@generated` header's version
 * line. A basalt-ui release therefore moves the file and forces a no-op commit on every upgrade
 * that ships a committed generated sheet — a deliberate simplification.
 */
describe('tokens:css --check', () => {
  const check = (out: string) => {
    const { value, log } = capture(() => tokensCss(['--check', '--out', out], dir))
    return { code: value, log }
  }

  it('passes when the file is byte-identical to what would be emitted', () => {
    emit([])
    const { code, log } = check('out.css')
    expect(code).toBe(0)
    expect(log).toContain('is up to date')
  })

  it('FAILS when the emitting VERSION on line 2 differs — the comparison is byte-exact', () => {
    const lines = emit([]).split('\n')
    lines[1] = (lines[1] as string).replace(/basalt-ui [\d.]+/, 'basalt-ui 0.0.1')
    writeFileSync(resolve(dir, 'out.css'), lines.join('\n'))
    const { code, log } = check('out.css')
    expect(code).toBe(1)
    expect(log).toContain('differs from what')
  })

  it('FAILS when line 2 names different flags — the invocation line 1 points at is gated', () => {
    const lines = emit([]).split('\n')
    lines[1] = (lines[1] as string).replace(
      '`basalt-ui tokens:css`',
      '`basalt-ui tokens:css --vibrancy 1`',
    )
    writeFileSync(resolve(dir, 'out.css'), lines.join('\n'))
    expect(check('out.css').code).toBe(1)
  })

  it('FAILS when the provenance line is deleted outright — a blank line is not a free pass', () => {
    const lines = emit([]).split('\n')
    lines[1] = ''
    writeFileSync(resolve(dir, 'out.css'), lines.join('\n'))
    expect(check('out.css').code).toBe(1)
  })

  it('STILL fails when a token value actually moved', () => {
    writeFileSync(resolve(dir, 'out.css'), emit([]).replace('--basalt-canvas', '--basalt-canvass'))
    const { code, log } = check('out.css')
    expect(code).toBe(1)
    expect(log).toContain('differs from what')
  })

  it('needs --out: there is nothing to compare stdout to', () => {
    expect(capture(() => tokensCss(['--check'], dir)).value).toBe(1)
  })

  it('the header itself is unchanged — the `@generated` exemption needs both lines verbatim', () => {
    const lines = emit([]).split('\n')
    expect(lines[0]).toBe(GENERATED_HEADER_LINE)
    expect(lines[1]).toMatch(/^\/\* basalt-ui [\d.]+ — `basalt-ui tokens:css` \*\/$/)
  })
})

describe('tokens:css --accents', () => {
  it('emits the accent sheet the emitter returns, the header naming the flag', () => {
    const out = emit(['--accents', 'violet,teal'])
    expect(out.split('\n').slice(2).join('\n')).toBe(
      emitAccentsCss({ version: '0', accents: ['violet', 'teal'] })
        .split('\n')
        .slice(2)
        .join('\n'),
    )
    expect(out.split('\n')[1]).toContain('--accents violet,teal')
    expect(out).toContain(":root[data-accent='violet']")
  })

  it('takes the base from --accent and --neutral', () => {
    const out = body(['--accents', 'blue,teal', '--accent', '#0d9488'])
    expect(out).toContain("data-accent='blue'")
    expect(out).not.toContain("data-accent='teal'")
  })

  it('refuses an unknown name, naming the set', () => {
    const { value, log } = capture(() => tokensCss(['--accents', 'violet,red'], dir))
    expect(value).toBe(1)
    expect(log).toContain("got 'red'")
    expect(log).toContain('blue, violet, rose, orange, green, teal')
  })

  it('refuses --selector, --format json and --extra beside it', () => {
    for (const extra of [
      ['--selector', ':root[x]'],
      ['--format', 'json'],
      ['--extra', 'x.ts'],
    ])
      expect(capture(() => tokensCss(['--accents', 'violet', ...extra], dir)).value).toBe(1)
  })
})

describe('tokens:css --out on a sheet the manifest records', () => {
  const note = 'writes it back'

  beforeEach(() => {
    mkdirSync(resolve(dir, '.basalt'), { recursive: true })
    writeFileSync(
      resolve(dir, '.basalt/manifest.json'),
      JSON.stringify({
        format: 1,
        profile: 'tokens',
        version: '',
        roots: { '.': 'tokens' },
        tokens: [{ out: 'out.css', format: 'css', flags: ['--accent', '#0f8a7e'] }],
      }),
    )
  })

  it('says so in one line when the flags differ', async () => {
    const { log: original } = console
    const lines: string[] = []
    console.log = (...args: unknown[]) => lines.push(args.join(' '))
    try {
      expect(await run(['tokens:css', '--accent', '#aa3377', '--out', 'out.css'], dir)).toBe(0)
    } finally {
      console.log = original
    }
    expect(lines.filter((line) => line.includes(note))).toHaveLength(1)
  })

  it('stays quiet for the recorded flags and for another file', async () => {
    const { log: original } = console
    const lines: string[] = []
    console.log = (...args: unknown[]) => lines.push(args.join(' '))
    try {
      await run(['tokens:css', '--accent=#0F8A7E', '--out', './out.css'], dir)
      await run(['tokens:css', '--out', 'other.css'], dir)
    } finally {
      console.log = original
    }
    expect(lines.filter((line) => line.includes(note))).toEqual([])
  })
})
