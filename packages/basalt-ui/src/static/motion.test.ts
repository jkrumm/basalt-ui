/**
 * The static motion contract on the sheet a page loads: whatever hides or moves content sits inside
 * `prefers-reduced-motion: no-preference` and, for the utilities of `static.css` itself, inside an
 * `@supports` of the feature that finishes it, so a browser that skips either shows the finished page.
 * What a browser then does is `tests/layout/static-motion.layout.test.ts`.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { compile } from 'tailwindcss'
import { generateCss } from '../css/generate'

const CSS_DIR = join(import.meta.dir, '../css')
const require = createRequire(import.meta.url)
const TAILWIND = join(dirname(require.resolve('tailwindcss/package.json')), 'index.css')

const CLASSES = [
  'reveal',
  'stagger',
  'count-up',
  'marquee',
  'animate-enter-overlay',
  'animate-enter-item',
  'animate-enter-card',
  'border-beam',
  'border-beam-hover',
  'border-beam-run',
  'border-light',
  'cta-shine',
  'mesh-field',
  'spotlight',
  'scroll-stagger',
  'scroll-more',
  'chart-draw',
  'ink-fall',
  'mark-fade',
  'mark-hatch',
  'mark-dots',
]

const built = await (async () => {
  const { build } = await compile(generateCss()['static.css'], {
    base: CSS_DIR,
    loadStylesheet: async (id) => {
      const path = id === 'tailwindcss' ? TAILWIND : join(CSS_DIR, id)
      return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
    },
  })
  return build(CLASSES)
})()

type Declaration = {
  readonly path: readonly string[]
  readonly prop: string
  readonly value: string
}

/** Every declaration with the preludes that hold it, and every block prelude. */
function parse(css: string): { declarations: Declaration[]; preludes: string[][] } {
  const declarations: Declaration[] = []
  const preludes: string[][] = []
  const path: string[] = []
  const flush = (text: string): void => {
    const at = text.indexOf(':')
    if (at > 0 && !text.startsWith('@')) {
      declarations.push({
        path: [...path],
        prop: text.slice(0, at).trim(),
        value: text.slice(at + 1).trim(),
      })
    }
  }
  let buffer = ''
  let quote = ''
  let depth = 0
  for (const char of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (quote !== '') {
      if (char === quote) quote = ''
      buffer += char
    } else if (char === '"' || char === "'") {
      quote = char
      buffer += char
    } else if (char === '(' || char === ')') {
      depth += char === '(' ? 1 : -1
      buffer += char
    } else if (char === '{' && depth === 0) {
      path.push(buffer.trim().replace(/\s+/g, ' '))
      preludes.push([...path])
      buffer = ''
    } else if (char === '}' && depth === 0) {
      flush(buffer.trim())
      path.pop()
      buffer = ''
    } else if (char === ';' && depth === 0) {
      flush(buffer.trim())
      buffer = ''
    } else {
      buffer += char
    }
  }
  return { declarations, preludes }
}

const HIDES: Readonly<Record<string, RegExp>> = {
  opacity: /^0?\.?\d*$/,
  visibility: /hidden/,
  display: /none/,
  'content-visibility': /hidden/,
  overflow: /hidden|clip/,
  '-webkit-text-fill-color': /transparent/,
  transform: /translate|scale/,
  translate: /./,
  'clip-path': /./,
}
const hides = ({ prop, value }: Declaration): boolean =>
  (HIDES[prop]?.test(value) ?? false) && !(prop === 'opacity' && Number(value) >= 1)

const busy = (path: readonly string[]): boolean =>
  path.some((p) => p.includes("[aria-busy='true']"))
const noPreference = (path: readonly string[]): boolean =>
  path.some((p) => p.startsWith('@media') && p.includes('prefers-reduced-motion: no-preference'))
const supported = (path: readonly string[]): boolean => path.some((p) => p.startsWith('@supports'))
const UTILITY =
  /\.(reveal|count-up|marquee|border-beam|border-light|cta-shine|mesh-field|spotlight|scroll-stagger|chart-draw)\b/
const MOTION_FRAMES = /^basalt-(enter-|count|marquee|beam|mesh|spotlight|chart-draw)/

/** What would show a hidden or half-built page to a browser that runs no motion. */
function violations(css: string): string[] {
  const { declarations, preludes } = parse(css)
  const out: string[] = []
  const report = (path: readonly string[], what: string): number =>
    out.push(`${path.join(' > ')} { ${what} }`)
  for (const declaration of declarations) {
    const { path, prop, value } = declaration
    const frames = path.find((p) => p.startsWith('@keyframes'))?.split(' ')[1]
    const line = `${prop}: ${value}`
    if (frames !== undefined) {
      if (MOTION_FRAMES.test(frames) && !noPreference(path)) report(path, line)
      continue
    }
    const guarded = noPreference(path) && supported(path)
    if (path.some((p) => UTILITY.test(p))) {
      // The copy of a marquee group is no content: without motion it is gone.
      const copy = path.some((p) => p.endsWith("[aria-hidden='true']")) && value === 'none'
      // A hover ring or light is ornament, not content: without motion it still shows only on hover and focus.
      const ring =
        prop === 'opacity' && path.some((p) => /\.border-(beam-hover|beam-run|light)\b/.test(p))
      if (!guarded && !copy && !ring && (hides(declaration) || /^animation(-name)?$/.test(prop))) {
        report(path, line)
      }
    }
    if (prop === 'view-transition-name' && !guarded) report(path, line)
  }
  for (const path of preludes) {
    if (path.at(-1) === '@view-transition' && !(noPreference(path) && supported(path))) {
      report(path, '')
    }
  }
  return out
}

describe('the static motion utilities', () => {
  test('every class and the page transition are in the built sheet', () => {
    for (const name of CLASSES) expect(built, name).toContain(`.${name}`)
    expect(built).toContain('@view-transition')
    expect(built).toContain('animation-timeline: view()')
    expect(built).toContain('animation-range: entry 0% entry 35%')
    expect(built).toContain('sibling-index()')
    // The effects' keyframes and the preset a staggered child enters with.
    for (const name of ['beam', 'mesh', 'spotlight', 'enter-item']) {
      expect(built).toContain(`@keyframes basalt-${name} {`)
    }
  })

  // Vite minifies a build's CSS with lightningcss, which folds an `animation` shorthand and
  // `animation-timeline` into one value no browser accepts.
  test('a scroll-driven animation survives the minifier', () => {
    const vite = createRequire(require.resolve('vite/package.json'))
    // Vite's own copy, which the package does not depend on and so has no types for here.
    const { transform } = vite('lightningcss') as {
      transform(options: { filename: string; code: Uint8Array; minify: true }): { code: Uint8Array }
    }
    const { code } = transform({ filename: 'static.css', code: Buffer.from(built), minify: true })
    const minified = String(code)
    const { declarations } = parse(minified)
    const scrolled = declarations.filter(
      ({ prop, value }) => prop === 'animation-timeline' && value === 'view()',
    )
    expect(scrolled).toHaveLength(2)
    // `scroll-more`, the fade of a list's bottom edge, rides its own scroll timeline.
    const faded = declarations.filter(
      ({ prop, value }) => prop === 'animation-timeline' && value.startsWith('scroll('),
    )
    expect(faded).toHaveLength(1)
    scrolled.push(...faded)
    for (const { path } of scrolled) {
      const own = declarations.filter((d) => d.path.join() === path.join())
      expect(own.map(({ prop }) => prop)).toContain('animation-name')
      expect(own.map(({ prop }) => prop)).not.toContain('animation')
    }
  })

  test('mark-dots is a mask inside its @supports guard, with no color of its own', () => {
    const rule = /@utility mark-dots \{[\s\S]*?\n\}\n/.exec(generateCss()['static.css'])?.[0] ?? ''
    expect(rule).toMatch(/^@utility mark-dots \{\n  @supports \(mask-image: /)
    expect(rule).toContain('mask-size: 5px 5px')
    expect(rule).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl|oklch|color-mix/i)
  })

  test('border-beam-run shows and turns only while the element is aria-busy', () => {
    const rule =
      /@utility border-beam-run \{[\s\S]*?\n\}\n/.exec(generateCss()['static.css'])?.[0] ?? ''
    expect(rule).not.toBe('')
    const { declarations } = parse(
      built.slice(built.indexOf(':where(.border-beam-run)'), built.indexOf(':where(.border-beam)')),
    )
    const mine = declarations.filter(({ path }) => path.some((p) => p.includes('.border-beam-run')))
    const animations = mine.filter(({ prop }) => prop.startsWith('animation'))
    expect(animations.length).toBeGreaterThan(0)
    // Outside the busy selector the turn exists only paused; nothing in it runs unless the attribute is set.
    for (const { path, prop, value } of animations) {
      if (busy(path)) expect(`${prop}: ${value}`).toBe('animation-play-state: running')
      else expect(value).toMatch(/\bpaused$/)
      expect(noPreference(path) && supported(path)).toBe(true)
    }
    // At rest the ring is out; only the busy selector shows it.
    const opacities = mine.filter(({ prop }) => prop === 'opacity')
    expect(opacities.filter(({ path }) => !busy(path)).map(({ value }) => value)).toEqual(['0'])
    expect(opacities.filter(({ path }) => busy(path)).map(({ value }) => value)).toEqual(['1'])
    // No reduced-motion preference is a still ring while busy: the opacity rules stand outside the guard.
    expect(opacities.every(({ path }) => !noPreference(path))).toBe(true)
  })

  test('cta-shine lights its element on hover and focus, and slides only with a motion preference', () => {
    const { declarations } = parse(built.slice(built.indexOf('.cta-shine {')))
    const mine = declarations.filter(({ path }) => path.some((p) => p.includes('.cta-shine')))
    const shadows = mine.filter(({ prop }) => prop === 'box-shadow')
    expect(shadows.length).toBeGreaterThan(0)
    // The glow is a state of the element, shown with no motion preference too; its tokens are the brand's.
    for (const { path, value } of shadows) {
      expect(noPreference(path)).toBe(false)
      expect(value).toContain('--basalt-glow-ink')
    }
    expect(shadows.some(({ path }) => path.some((p) => p.includes(':hover')))).toBe(true)
    expect(shadows.some(({ path }) => path.every((p) => !p.includes(':hover')))).toBe(true)
    // The slide and every transition wait for a motion preference; the fill is never hidden or moved.
    const moving = mine.filter(
      ({ prop }) => prop.startsWith('transition') || prop === 'background-position',
    )
    expect(moving.length).toBeGreaterThan(0)
    for (const { path } of moving) expect(noPreference(path) && supported(path)).toBe(true)
    expect(mine.filter(({ prop }) => prop === 'animation')).toEqual([])
    // Two classes' worth of specificity, so a Button's own transition-colors does not drop the glow's fade.
    expect(moving.every(({ path }) => path.some((p) => p.startsWith('&&')))).toBe(true)
  })

  test('the area-fill recipe prints the rule its browser fixture compiles', () => {
    const root = join(import.meta.dir, '..', '..', '..', '..')
    const recipe = readFileSync(join(root, 'apps/playground/src/recipes/area-fill.tsx'), 'utf8')
    const printed = /AREA_FILL_CSS = `([^`]+)`/.exec(recipe)?.[1]
    const fixture = readFileSync(
      join(root, 'packages/basalt-ui/tests/layout/fixture/charts-area-fill.css'),
      'utf8',
    )
    expect(printed).toBeDefined()
    expect(fixture).toContain(printed!)
  })

  test('nothing hides or moves content outside the two guards', () => {
    expect(violations(built)).toEqual([])
  })

  test('the check catches a start state with no guard', () => {
    expect(violations('.reveal { opacity: 0; }')).toHaveLength(1)
    expect(violations('.marquee { & > * { translate: -100%; } }')).toHaveLength(1)
    expect(
      violations(
        '@media (prefers-reduced-motion: no-preference) { .count-up { visibility: hidden } }',
      ),
    ).toHaveLength(1)
    expect(violations('@keyframes basalt-enter-card { from { opacity: 0 } }')).toHaveLength(1)
    expect(violations('@view-transition { navigation: auto; }')).toHaveLength(1)
  })

  test('only the site sheet carries them', () => {
    const app = generateCss()['tailwind.css']
    for (const name of [
      '@utility reveal',
      '@utility count-up',
      '@utility marquee',
      '@utility border-beam',
      '@utility mesh-field',
      '@utility spotlight',
      '@utility scroll-stagger',
      '@utility mark-',
      '@view-transition',
      '@property --basalt-beam-angle',
    ]) {
      expect(app).not.toContain(name)
    }
  })
})

describe('ink-fall', () => {
  test('clips the ink only on a screen with its own colors, so print and forced colors keep it', () => {
    const clipped = parse(built).declarations.filter(
      ({ prop, value }) => prop === 'color' && value === 'transparent',
    )
    const inkFall = clipped.filter(({ path }) => path.some((p) => p.includes('ink-fall')))
    expect(inkFall).toHaveLength(1)
    expect(inkFall[0]?.path.join(' ')).toContain('screen and (forced-colors: none)')
  })
})
