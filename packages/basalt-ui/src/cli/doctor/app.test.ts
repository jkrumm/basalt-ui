import { afterEach, describe, expect, it } from 'bun:test'

import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'

import { cleanupTrees, editManifest, makeTree, runCheck, VITE_CONFIG } from './fixture.test'

afterEach(cleanupTrees)

const PKG_ROOT = join(import.meta.dirname, '../../..')

const router = (
  defaults: string[],
): string => `import { createRouter } from '@tanstack/react-router'
export const router = createRouter({ routeTree, ${defaults.map((d) => `${d}: X`).join(', ')} })
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
`

const DEFAULTS = ['defaultErrorComponent', 'defaultNotFoundComponent', 'defaultPendingComponent']

describe('check 12: app wiring', () => {
  it('passes on a healthy app tree', async () => {
    expect((await runCheck(makeTree('app'), 12)).status).toBe('pass')
  })

  it.each(DEFAULTS)(
    'a profile app tree missing %s fails, and passes with all three',
    async (missing) => {
      const kept = DEFAULTS.filter((d) => d !== missing)
      const r = await runCheck(makeTree('app', { 'src/router.tsx': router(kept) }), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain(`createRouter does not set ${missing}`)
      expect(
        (await runCheck(makeTree('app', { 'src/router.tsx': router(DEFAULTS) }), 12)).status,
      ).toBe('pass')
    },
  )

  it('does not ask a bridge profile for router defaults', async () => {
    expect((await runCheck(makeTree('bridge'), 12)).status).toBe('pass')
  })

  it('fails without a Register declaration', async () => {
    const source = router(DEFAULTS).replace(/declare module[\s\S]*$/, '')
    const r = await runCheck(makeTree('app', { 'src/router.tsx': source }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('`Register` interface is not declared')
  })

  it.each(['tsc -b && vite build', 'tsc && echo ok', 'tsc -b'])(
    'fails a build script that runs tsc before the route tree is generated: %s',
    async (script) => {
      const pkg = JSON.stringify({ name: 'app', scripts: { build: script } })
      const r = await runCheck(makeTree('app', { 'package.json': pkg }), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain('script "build"')
      expect(r.detail).toContain('vite build && tsc -b')
      expect(r.detail.split('script "build"')).toHaveLength(2)
    },
  )

  it.each(['vite build && tsc -b', 'tsr generate && tsc -b', 'vite build', 'echo done'])(
    'passes a script that generates the tree first or never runs tsc: %s',
    async (script) => {
      const pkg = JSON.stringify({ name: 'app', scripts: { build: script } })
      expect((await runCheck(makeTree('app', { 'package.json': pkg }), 12)).status).toBe('pass')
    },
  )

  it('fails without autoCodeSplitting in the vite config', async () => {
    const r = await runCheck(
      makeTree('app', { 'vite.config.ts': 'export default { plugins: [] }\n' }),
      12,
    )
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('autoCodeSplitting')
    expect(r.detail).toContain('searched for vite.config.* in .')
  })

  it('names the directories it searched when no <html> element is found', async () => {
    const r = await runCheck(makeTree('app', { 'index.html': null }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('searched for index.html in ., src and the root route')
  })

  it('asks no autoCodeSplitting of a route tree built in code', async () => {
    const r = await runCheck(
      makeTree('app', {
        'vite.config.ts': 'export default { plugins: [] }\n',
        'index.html': null,
        'src/main.tsx':
          'export const router = createRouter({ routeTree: root.addChildren([home]) })\n',
      }),
      12,
    )
    expect(r.detail).not.toContain('autoCodeSplitting')
  })

  describe('the Vite plugins, the stylesheet entry and the viewport meta', () => {
    it('fails a config without tailwindcss() and basalt(), naming the list and the setup step', async () => {
      const config =
        "import react from '@vitejs/plugin-react'\nexport default { plugins: [tanstackRouter({ autoCodeSplitting: true }), react()] }\n"
      const r = await runCheck(makeTree('app', { 'vite.config.ts': config }), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain(
        'vite.config.ts: the plugins must be [tanstackRouter(), react(), tailwindcss(), basalt()] with basalt from basalt-ui/vite (basalt-app setup: Vite plugins)',
      )
    })

    it('asks a bridge config for [react(), tailwindcss(), basalt()]', async () => {
      const config = 'export default { plugins: [react()] }\n'
      const r = await runCheck(makeTree('bridge', { 'vite.config.ts': config }), 12)
      expect(r.detail).toContain('the plugins must be [react(), tailwindcss(), basalt()]')
    })

    it('fails the router plugin after react()', async () => {
      const config = VITE_CONFIG.replace(
        'tanstackRouter({ autoCodeSplitting: true }), react()',
        'react(), tanstackRouter({ autoCodeSplitting: true })',
      )
      const r = await runCheck(makeTree('app', { 'vite.config.ts': config }), 12)
      expect(r.detail).toContain(
        'vite.config.ts: tanstackRouter() must come before react() (basalt-app setup: Vite plugins)',
      )
    })

    it('fails when no stylesheet imports basalt-ui/tailwind.css', async () => {
      const r = await runCheck(makeTree('app', { 'src/styles.css': '.page { color: red }\n' }), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain(
        'no stylesheet entry imports basalt-ui/tailwind.css; make the entry exactly:',
      )
      expect(r.detail).toContain('(basalt-app setup: Stylesheet entry)')
    })

    it('reads a viewport meta inside an HTML comment as no viewport', async () => {
      const html = `<!doctype html>\n<html lang="en" data-theme="dark">\n<head><!-- <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" /> --></head>\n<body></body>\n</html>\n`
      const r = await runCheck(makeTree('app', { 'index.html': html }), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain('index.html: the viewport meta must be <meta name="viewport"')
    })

    it.each(['<meta name="viewport" content="width=device-width, initial-scale=1.0" />', ''])(
      'fails an index.html whose viewport meta is %j',
      async (meta) => {
        const html = `<!doctype html>\n<html lang="en" data-theme="dark">\n<head>${meta}</head>\n<body></body>\n</html>\n`
        const r = await runCheck(makeTree('app', { 'index.html': html }), 12)
        expect(r.status).toBe('fail')
        expect(r.detail).toContain('index.html: the viewport meta must be <meta name="viewport"')
        expect(r.detail).toContain('(basalt-app setup: Viewport)')
      },
    )
  })

  it('reads a commented-out basalt() and tailwindcss() as not wired', async () => {
    const config =
      "import basalt from 'basalt-ui/vite'\n// plugins: [basalt(), tailwindcss()]\nexport default { plugins: [tanstackRouter({ autoCodeSplitting: true }), react()] }\n"
    const r = await runCheck(makeTree('app', { 'vite.config.ts': config }), 12)
    expect(r.detail).toContain('the plugins must be [')
  })

  it('reads no site wiring order from a comment above the integrations', async () => {
    const config = `// basaltAstro() goes after react()\n${SITE}`
    const r = await runCheck(makeTree('site', { 'astro.config.mjs': config }), 12)
    expect(r.status).toBe('pass')
  })

  it('fails notify without a ToastHost, and passes with one', async () => {
    const notifying = "import { notify } from 'basalt-ui'\nnotify({ message: 'x' })\n"
    const r = await runCheck(makeTree('app', { 'src/toast.tsx': notifying }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('no ToastHost')
    const host = `${notifying}export const App = () => <ToastHost />\n`
    expect((await runCheck(makeTree('app', { 'src/toast.tsx': host }), 12)).status).toBe('pass')
  })

  it('does not ask a parts library to render a ToastHost', async () => {
    const notifying = "import { notify } from 'basalt-ui'\nnotify({ message: 'x' })\n"
    const r = await runCheck(makeTree('parts', { 'src/toast.tsx': notifying }), 12)
    expect(r.status).toBe('pass')
  })

  it('does not count a ToastHost named in a comment', async () => {
    const notifying =
      "import { notify } from 'basalt-ui'\nnotify({ message: 'x' })\n// <ToastHost />\n"
    const r = await runCheck(makeTree('app', { 'src/toast.tsx': notifying }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('no ToastHost')
  })

  it('fails an <html> with no lang', async () => {
    const html = '<!doctype html>\n<html data-theme="dark">\n<body></body>\n</html>\n'
    const r = await runCheck(makeTree('app', { 'index.html': html }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('<html> has no lang')
  })

  it('reads an <html> inside a comment as no markup', async () => {
    const commented =
      '// <html> wraps the app below\n/* <html lang="en"> */\nexport const Root = () => null\n'
    const r = await runCheck(makeTree('app', { 'src/basalt-root.tsx': commented }), 12)
    expect(r.status).toBe('pass')
  })

  it('reads a string holding a comment opener as code, not as a comment', async () => {
    const tsx =
      'const glob = \'./routes/*.tsx\'\nexport const Root = () => <html data-theme="dark"><body /></html>\n/** doc */\n'
    const r = await runCheck(makeTree('app', { 'src/basalt-root.tsx': tsx }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('src/basalt-root.tsx: <html> has no lang')
  })

  it('reads an <html> inside an HTML comment as no markup', async () => {
    const commentedLang =
      '<!-- <html lang="en"> -->\n<html data-theme="dark">\n<body></body>\n</html>\n'
    const lang = await runCheck(makeTree('app', { 'index.html': commentedLang }), 12)
    expect(lang.detail).toContain('index.html: <html> has no lang')
    const commentedTag =
      '<!-- <html> was the old shell -->\n<html lang="en" data-theme="dark">\n<body></body>\n</html>\n'
    const tag = await runCheck(makeTree('app', { 'index.html': commentedTag }), 12)
    expect(tag.detail).not.toContain('has no lang')
  })

  it('fails a real <html> without lang beside a commented one', async () => {
    const tsx =
      '// <html lang="en"> is the document\nexport const Root = () => <html data-theme="dark"><body /></html>\n'
    const r = await runCheck(makeTree('app', { 'src/basalt-root.tsx': tsx }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('src/basalt-root.tsx: <html> has no lang')
  })

  it('fails a legacy scheme-attribute selector', async () => {
    const css = '[data-mantine-color-scheme="dark"] .a { color: red }\n'
    const r = await runCheck(makeTree('app', { 'src/legacy.css': css }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('src/legacy.css')
  })

  describe('the boot script', () => {
    const VIEWPORT =
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />'
    const page = (tag: string, head = ''): string =>
      `<!doctype html>\n${tag}\n<head>${VIEWPORT}${head}</head>\n<body></body>\n</html>\n`

    const config = (options: string): string =>
      VITE_CONFIG.replace('basalt()', `basalt(${options})`)

    it('fails when <html> has no literal data-theme and nothing boots the scheme', async () => {
      const files = {
        'index.html': page('<html lang="en">'),
        'vite.config.ts': config('{ themeScript: false }'),
      }
      const r = await runCheck(makeTree('app', files), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain('no boot script')
    })

    it('fails when the only boot script sits in an HTML comment', async () => {
      const commented = page(
        '<html lang="en">',
        "<!-- <script>document.documentElement.setAttribute('data-theme', 'dark')</script> -->",
      )
      const files = { 'index.html': commented, 'vite.config.ts': config('{ themeScript: false }') }
      const r = await runCheck(makeTree('app', files), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain('no boot script')
    })

    it('passes a real inline boot script that sets data-theme', async () => {
      const real = page(
        '<html lang="en">',
        "<script>document.documentElement.setAttribute('data-theme', 'dark')</script>",
      )
      const files = { 'index.html': real, 'vite.config.ts': config('{ themeScript: false }') }
      const r = await runCheck(makeTree('app', files), 12)
      expect(r.status).toBe('pass')
    })

    it('passes a boot script that sets data-theme inside a template literal', async () => {
      const real = page(
        '<html lang="en">',
        "<script>document.documentElement.setAttribute(`data-theme`, 'dark')</script>",
      )
      const files = { 'index.html': real, 'vite.config.ts': config('{ themeScript: false }') }
      const r = await runCheck(makeTree('app', files), 12)
      expect(r.status).toBe('pass')
    })

    it('passes a literal data-theme on <html> with no boot script (a dark-only app)', async () => {
      const r = await runCheck(
        makeTree('app', { 'index.html': page('<html lang="en" data-theme="dark">') }),
        12,
      )
      expect(r.status).toBe('pass')
    })

    it('passes when basalt() from basalt-ui/vite injects the boot script', async () => {
      const html = page('<html lang="en">')
      const on = await runCheck(
        makeTree('app', { 'index.html': html, 'vite.config.ts': config('{}') }),
        12,
      )
      expect(on.status).toBe('pass')
      const off = await runCheck(
        makeTree('app', { 'index.html': html, 'vite.config.ts': config('{ themeScript: false }') }),
        12,
      )
      expect(off.status).toBe('fail')
    })
  })

  it('never fails a missing Playwright, declared viewports included', async () => {
    const dir = makeTree('app')
    editManifest(dir, (m) => void (m.viewports = ['1440x900']))
    expect((await runCheck(dir, 12)).status).toBe('pass')
  })

  describe('a nav link needs a route file', () => {
    const NAV = (...to: string[]): string =>
      `import { linkOptions } from '@tanstack/react-router'
export const NAV = defineNav({ sections: [{ id: 'm', label: 'M', items: [${to
        .map((t, i) => `{ id: 'i${i}', label: 'I', link: linkOptions({ to: '${t}' }) }`)
        .join(', ')}] }] })
`
    const LAYOUT = "export const Route = createFileRoute('/_app')({})\n"
    const PAGE = "export const Route = createFileRoute('/_app/x')({})\n"
    const tree = (nav: string[], routes: Record<string, string>): string =>
      makeTree('app', { 'src/lib/nav.tsx': NAV(...nav), ...routes })

    it('fails a link to / when only the layout exists, naming the file and the path', async () => {
      const r = await runCheck(tree(['/'], { 'src/routes/_app.tsx': LAYOUT }), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain('src/lib/nav.tsx links to / but no route file')
    })

    it.each([
      ['src/routes/_app/index.tsx', '/'],
      ['src/routes/_app.index.tsx', '/'],
      ['src/routes/index.tsx', '/'],
      ['src/routes/_app/runs.tsx', '/runs'],
      ['src/routes/_app.runs.index.tsx', '/runs'],
      ['src/routes/_app/runs/index.tsx', '/runs'],
      ['src/routes/_app/runs/$id.tsx', '/runs/$id'],
      ['src/routes/_app/runs/$id.tsx', '/runs/42'],
      ['src/routes/(admin)/users.tsx', '/users'],
      ['src/routes/_app/docs/$.tsx', '/docs/a/b'],
    ])('passes %s for a link to %s', async (route, to) => {
      const r = await runCheck(tree([to], { 'src/routes/_app.tsx': LAYOUT, [route]: PAGE }), 12)
      expect(r.detail).not.toContain('no route file')
      expect(r.status).toBe('pass')
    })

    it('reports each unserved link once and only those', async () => {
      const r = await runCheck(
        tree(['/', '/runs', '/gone'], {
          'src/routes/_app.tsx': LAYOUT,
          'src/routes/_app/index.tsx': PAGE,
          'src/routes/_app/runs.tsx': PAGE,
        }),
        12,
      )
      expect(r.status).toBe('fail')
      expect(r.detail).toContain('links to /gone but')
      expect(r.detail).not.toContain('links to / but')
      expect(r.detail).not.toContain('links to /runs but')
    })

    it('does not judge a code-routed app, which has no routes directory', async () => {
      expect((await runCheck(tree(['/anything'], {}), 12)).status).toBe('pass')
    })

    it('ignores a route file in an ignored (-) path and the root route', async () => {
      const r = await runCheck(
        tree(['/'], { 'src/routes/__root.tsx': LAYOUT, 'src/routes/-index.tsx': PAGE }),
        12,
      )
      expect(r.status).toBe('fail')
    })
  })

  describe('a generated .basalt/sources.css', () => {
    const config = VITE_CONFIG

    /** A tree on a real git repo, with the generated file added to the index. */
    function tracked(): string {
      const dir = makeTree('app', {
        'vite.config.ts': config,
        '.basalt/sources.css': '@source "../src";\n',
      })
      rmSync(join(dir, '.git'), { recursive: true })
      execFileSync('git', ['init', '-q'], { cwd: dir })
      execFileSync('git', ['add', '-f', '.basalt/sources.css'], { cwd: dir })
      return dir
    }

    it('is reported when git tracks it', async () => {
      const r = await runCheck(tracked(), 12)
      expect(r.status).toBe('fail')
      expect(r.detail).toContain('.basalt/sources.css is tracked by git')
      expect(r.detail).toContain('git rm --cached .basalt/sources.css')
    })

    it('passes once it is untracked', async () => {
      const dir = tracked()
      execFileSync('git', ['rm', '-q', '--cached', '.basalt/sources.css'], { cwd: dir })
      expect((await runCheck(dir, 12)).status).toBe('pass')
    })
  })
})

const layout = (body: string): string =>
  `<!doctype html>\n<html lang="en">\n<body${body}><slot /></body>\n</html>\n`

describe('check 12: a hidden input beside a basalt control', () => {
  const form = (from: string) => `import { Switch } from '${from}'
export const F = () => (
  <form>
    <Switch />
    <input type="hidden" name="on" />
  </form>
)
`

  it('warns, and stays quiet beside a part of another library', async () => {
    const warned = await runCheck(
      makeTree('app', { 'src/form.tsx': form('basalt-ui/ui/switch') }),
      12,
    )
    expect(warned.status).toBe('pass')
    expect(warned.warnings?.join('\n')).toContain('src/form.tsx: an <input type="hidden">')
    const other = await runCheck(makeTree('app', { 'src/form.tsx': form('./my-switch') }), 12)
    expect(other.warnings ?? []).toEqual([])
  })
})

describe('check 12: site root paint', () => {
  const SHEET = 'node_modules/basalt-ui/dist/css/static.css'
  const UNPAINTED = '.page { color: red; }\n'
  const PAINTED = ':where(:root) {\n  background-color: var(--basalt-canvas);\n}\n'

  it('fails a layout that no class and no installed sheet paints', async () => {
    const dir = makeTree('site', { 'src/layouts/Layout.astro': layout(''), [SHEET]: UNPAINTED })
    const r = await runCheck(dir, 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain('src/layouts/Layout.astro leaves the root unpainted')
  })

  it('passes a layout whose body carries bg-background', async () => {
    const body = ' class="bg-background text-foreground"'
    const dir = makeTree('site', { 'src/layouts/Layout.astro': layout(body), [SHEET]: UNPAINTED })
    expect((await runCheck(dir, 12)).status).toBe('pass')
  })

  it('does not count a variant-prefixed bg-background as painting the root', async () => {
    const dir = makeTree('site', {
      'src/layouts/Layout.astro': layout(' class="dark:bg-background"'),
      [SHEET]: UNPAINTED,
    })
    expect((await runCheck(dir, 12)).status).toBe('fail')
  })

  it('counts a bg-background inside a template-literal class', async () => {
    const body = ' class={`bg-background ${extra}`}'
    const dir = makeTree('site', { 'src/layouts/Layout.astro': layout(body), [SHEET]: UNPAINTED })
    expect((await runCheck(dir, 12)).status).toBe('pass')
  })

  it('passes when the installed sheet paints the root', async () => {
    const dir = makeTree('site', { 'src/layouts/Layout.astro': layout(''), [SHEET]: PAINTED })
    expect((await runCheck(dir, 12)).status).toBe('pass')
  })

  it('passes with no installed sheet to read', async () => {
    const dir = makeTree('site', { 'src/layouts/Layout.astro': layout('') })
    expect((await runCheck(dir, 12)).status).toBe('pass')
  })
})

describe('check 12: a site class that is also a utility', () => {
  const SHEET = 'node_modules/basalt-ui/dist/css/static.css'
  const sheet = "@import 'tailwindcss';\n@utility reveal {\n  opacity: 1;\n}\n"

  it('warns on a component style and a site sheet, with file and line, and still passes', async () => {
    const dir = makeTree('site', {
      [SHEET]: sheet,
      'src/components/Icon.astro':
        '<svg class="outline"></svg>\n<style>\n  .outline { fill: none }\n  .icon-only { content: ".underline" }\n</style>\n',
      'src/styles/site.css': '/* .hidden */\n@media print {\n  .page .reveal { opacity: 0 }\n}\n',
    })
    const r = await runCheck(dir, 12)
    expect(r.status).toBe('pass')
    expect(r.warnings?.map((w) => w.split(' is also')[0])).toEqual([
      'src/components/Icon.astro:3: .outline',
      'src/styles/site.css:3: .reveal',
    ])
  })

  // The bin runs under Node, whose import of a CommonJS module differs from Bun's.
  it('asks Tailwind under Node too', async () => {
    const dir = makeTree('site', { 'src/styles/site.css': '.underline { color: red }\n' })
    const built = await Bun.build({
      entrypoints: [join(import.meta.dirname, 'utility-clash.ts')],
      outdir: join(dir, 'out'),
      target: 'node',
      naming: '[name].mjs',
    })
    const sheet = { path: join(dir, 'sheet.css'), text: "@import 'tailwindcss';\n" }
    const script = `
      import { utilityClashes } from ${JSON.stringify(built.outputs[0]?.path)}
      const ctx = { root: ${JSON.stringify(dir)}, pkgRoot: ${JSON.stringify(PKG_ROOT)} }
      console.log(JSON.stringify(await utilityClashes(ctx, ['src'], ${JSON.stringify(sheet)})))`
    const out = execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' })
    expect(JSON.parse(out)).toEqual([expect.stringContaining('.underline is also a Tailwind')])
  })

  it('passes with a warning when the sheet cannot be asked', async () => {
    const dir = makeTree('site', {
      [SHEET]: "@import './gone.css';\n",
      'src/styles/site.css': '.outline { fill: none }\n',
    })
    const r = await runCheck(dir, 12)
    expect(r.status).toBe('pass')
    expect(r.warnings).toEqual([
      expect.stringContaining('site class clashes not checked: ./gone.css'),
    ])
  })
})

const SITE =
  "import react from '@astrojs/react'\nimport sitemap from '@astrojs/sitemap'\nimport { basaltAstro } from 'basalt-ui/astro'\nexport default { site: 'https://example.com', integrations: [react(), basaltAstro({ crawl: {} }), sitemap()] }\n"

describe('check 12: site address, sitemap and crawl', () => {
  it('passes a site with its address, @astrojs/sitemap and crawl', async () => {
    expect((await runCheck(makeTree('site'), 12)).status).toBe('pass')
  })

  it('reads a crawl option held in a config constant', async () => {
    for (const args of ['opts', '{ ...opts }']) {
      for (const [held, status] of [
        ['{ crawl: {} }', 'pass'],
        ['{}', 'fail'],
      ] as const) {
        const source = SITE.replace('{ crawl: {} }', args).replace(
          'export',
          `const opts = ${held}\nexport`,
        )
        expect((await runCheck(makeTree('site', { 'astro.config.mjs': source }), 12)).status).toBe(
          status,
        )
      }
    }
  })

  it('fails a crawl option it cannot resolve to an object', async () => {
    const source = SITE.replace('{ crawl: {} }', 'optionsFromElsewhere')
    expect((await runCheck(makeTree('site', { 'astro.config.mjs': source }), 12)).status).toBe(
      'fail',
    )
  })

  it('reads an aliased import, a shorthand site and a nested options object', async () => {
    const source = SITE.replace('import sitemap from', 'import map from')
      .replace(', sitemap()', ', map()')
      .replace("site: 'https://example.com', ", 'site, ')
      .replace('crawl: {}', "crawl: { disallow: ['/a'] }")
    expect((await runCheck(makeTree('site', { 'astro.config.mjs': source }), 12)).status).toBe(
      'pass',
    )
  })

  it.each([
    ['sets no site', SITE.replace("site: 'https://example.com', ", ''), 'sets no site:'],
    [
      'has no @astrojs/sitemap',
      SITE.replace("import sitemap from '@astrojs/sitemap'\n", '').replace(', sitemap()', ''),
      'adds no @astrojs/sitemap',
    ],
    [
      'imports @astrojs/sitemap and never lists it',
      SITE.replace(', sitemap()', ''),
      'adds no @astrojs/sitemap',
    ],
    ['has no crawl', SITE.replace('({ crawl: {} })', '()'), 'sets no crawl'],
    [
      'comments out sitemap()',
      SITE.replace(', sitemap()', ' /* sitemap() */'),
      'adds no @astrojs/sitemap',
    ],
    ['comments out crawl', SITE.replace('crawl: {} ', '/* crawl: {} */ '), 'sets no crawl'],
    ['sets crawl to false', SITE.replace('crawl: {}', 'crawl: false'), 'sets no crawl'],
    [
      'names sitemap() only in a string',
      SITE.replace(', sitemap()', '').replace('export', "const note = 'sitemap()'\nexport"),
      'adds no @astrojs/sitemap',
    ],
    [
      'calls a sitemap() that is not @astrojs/sitemap',
      SITE.replace("import sitemap from '@astrojs/sitemap'", 'const sitemap = () => ({})'),
      'adds no @astrojs/sitemap',
    ],
    [
      'puts crawl on another integration',
      SITE.replace('basaltAstro({ crawl: {} })', 'basaltAstro(), other({ crawl: {} })'),
      'sets no crawl',
    ],
    [
      'nests site in another option',
      SITE.replace("site: 'https://example.com', ", "vite: { site: 'x' }, "),
      'sets no site:',
    ],
    [
      'lists no integrations array',
      SITE.replace(/integrations: (\[.*\])/, 'integrations: list').replace(
        'export',
        'const list = $1\nexport'.replace('$1', '[react(), basaltAstro({ crawl: {} }), sitemap()]'),
      ),
      'lists no integrations array',
    ],
    [
      'sets crawl to undefined',
      SITE.replace('({ crawl: {} })', '({ crawl: undefined })'),
      'sets no crawl',
    ],
  ])('fails a site that %s', async (_, source, message) => {
    const r = await runCheck(makeTree('site', { 'astro.config.mjs': source }), 12)
    expect(r.status).toBe('fail')
    expect(r.detail).toContain(message)
  })
})
