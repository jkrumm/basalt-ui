/**
 * `basalt()` over the fixtures in test/fixtures/vite: programmatic Vite builds, no dev server.
 * Peer and seed gates at buildStart, the eject config (present only with ejects, and an SSR build
 * that resolves through it), sources.css and the head.
 */
import { afterAll, afterEach, describe, expect, it } from 'bun:test'
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import type { LanguageInput } from 'shiki'
import { build, createServer, resolveConfig } from 'vite'
import type { InlineConfig, ResolvedConfig } from 'vite'

import { themeScript } from '../css/theme-script'
import { renderStylelintConfig } from '../lint/stylelint/render'
import {
  EDIT,
  PARTS_PEERS,
  cleanup,
  eject,
  makeApp,
  read,
  readManifest,
  scratchDir,
  writeManifest,
} from '../../test/fixtures/vite/harness'
import type { App } from '../../test/fixtures/vite/harness'
import { workspaceLibraries } from './graph'
import { grammarKeys } from './code-languages'
import { basalt } from './index'

type BasaltOptions = Parameters<typeof basalt>[0]

afterEach(cleanup)

const started = Date.now()

// workbox-build writes its unbundled worker to a `tempy` dir and never removes it. Only a dir of this
// run whose worker imports workbox from this checkout goes.
afterAll(() => {
  const repo = join(import.meta.dir, '../../../..')
  for (const name of readdirSync(tmpdir())) {
    if (!/^[0-9a-f]{32}$/.test(name)) continue
    const dir = join(tmpdir(), name)
    const worker = join(dir, 'sw.js')
    if (!existsSync(worker) || statSync(worker).mtimeMs < started) continue
    if (readFileSync(worker, 'utf8').includes(`${repo}/node_modules/`)) {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

const config = (app: App, extra: InlineConfig = {}, options?: BasaltOptions): InlineConfig => ({
  root: app.dir,
  configFile: false,
  logLevel: 'silent',
  plugins: [basalt(options)],
  ...extra,
})

const failure = async (run: Promise<unknown>): Promise<string> => {
  try {
    await run
  } catch (err) {
    return (err as Error).message
  }
  throw new Error('expected the build to fail')
}

/** A service worker's URL, resolved against the worker's own location under `/v3/`. */
const inWorker = (url: string): string => new URL(url, 'https://app.test/v3/sw.js').pathname

/** The alias entries, `ssr.noExternal` and `optimizeDeps.exclude` that name basalt-ui. */
function basaltConfig(resolved: ResolvedConfig): {
  alias: string[]
  noExternal: unknown
  exclude: string[]
} {
  const alias = resolved.resolve.alias
    .map((entry) => String(entry.find))
    .filter((find) => find.includes('basalt-ui'))
  const noExternal = resolved.ssr.noExternal
  const exclude = (resolved.optimizeDeps.exclude ?? []).filter((id) => id.includes('basalt-ui'))
  return { alias, noExternal, exclude }
}

describe('peer gate', () => {
  it('names every missing peer of the closure in one command, and no engine', async () => {
    const app = makeApp('parts', [
      'class-variance-authority',
      'clsx',
      '@base-ui/react',
      '@ui-sdk/core',
      '@ui-sdk/react',
    ])
    const message = await failure(build(config(app)))
    expect(message).toContain('basalt-ui needs react')
    expect(message).toContain('basalt-ui/ui/button needs react-dom')
    expect(message).toContain('npm install --save react@^19.3.0 react-dom@^19.3.0')
    expect(message).not.toContain('@base-ui/react')
  })
})

/**
 * A workspace library with its own install of basalt-ui, as an isolated linker lays it out for a
 * second peer set: the app and the library each import `basalt-ui/core/cn`, marked per copy.
 */
function installTwice(app: App): void {
  const mark = (pkg: string, copy: string): void =>
    appendFileSync(join(pkg, 'src/core/cn.ts'), `\nexport const copy = '${copy}'\n`)
  const lib = join(scratchDir('basalt-lib-'), 'ui-lib')
  const second = join(lib, 'node_modules/basalt-ui')
  cpSync(app.pkg, second, { recursive: true })
  for (const peer of ['clsx', 'tailwind-merge']) {
    const at = join(app.pkg, '../../node_modules', peer)
    if (existsSync(at)) symlinkSync(realpathSync(at), join(lib, 'node_modules', peer))
  }
  mark(app.pkg, 'app-copy')
  mark(second, 'second-copy')
  mkdirSync(join(lib, 'src'), { recursive: true })
  writeFileSync(join(lib, 'package.json'), '{ "name": "ui-lib", "exports": "./src/index.ts" }')
  writeFileSync(join(lib, 'src/index.ts'), "export { copy } from 'basalt-ui/core/cn'\n")
  symlinkSync(lib, join(app.dir, 'node_modules/ui-lib'))
  writeFileSync(join(app.dir, 'package.json'), '{ "dependencies": { "ui-lib": "*" } }')
  writeFileSync(
    join(app.dir, 'src/main.tsx'),
    "import { copy } from 'basalt-ui/core/cn'\nimport { copy as library } from 'ui-lib'\nconsole.log(copy, library)\n",
  )
}

const builtJs = async (app: App, extra: InlineConfig = {}): Promise<string> => {
  const out = (await build(config(app, { build: { write: false }, ...extra }))) as {
    output: { code?: string }[]
  }
  return out.output.map((file) => file.code ?? '').join('\n')
}

describe('one basalt-ui copy', () => {
  it('a workspace library with its own install gets the app copy', async () => {
    const app = makeApp('parts')
    installTwice(app)
    const js = await builtJs(app)
    expect(js).toContain('app-copy')
    expect(js).not.toContain('second-copy')
  })

  it('without basalt() the same app bundles both', async () => {
    const app = makeApp('parts')
    installTwice(app)
    expect(await builtJs(app, { plugins: [] })).toContain('second-copy')
  })

  it('a root that resolves no basalt-ui dedupes nothing', async () => {
    const app = makeApp('parts')
    rmSync(app.pkg, { recursive: true })
    const resolved = await resolveConfig(config(app), 'build')
    expect(resolved.resolve.dedupe).not.toContain('basalt-ui')
  })
})

describe('first load', () => {
  type Chunk = {
    type: string
    fileName: string
    isEntry?: boolean
    imports?: string[]
    code?: string
  }

  /** An entry over three engines, each also read by one lazy page: a split by importer set. */
  const lazyApp = (): App => {
    const app = makeApp('parts')
    const write = (file: string, code: string): void => {
      mkdirSync(dirname(join(app.dir, file)), { recursive: true })
      writeFileSync(join(app.dir, file), code)
    }
    const names = ['a', 'b', 'c']
    for (const name of names) {
      write(
        `node_modules/d3-${name}/package.json`,
        `{ "name": "d3-${name}", "module": "index.js" }`,
      )
      write(`node_modules/d3-${name}/index.js`, `export const ${name} = 'engine-${name}'\n`)
      write(
        `src/page-${name}.ts`,
        `import { ${name} } from 'd3-${name}'\nconsole.log('page', ${name})\n`,
      )
    }
    write(
      'src/main.tsx',
      names.map((name) => `import { ${name} } from 'd3-${name}'`).join('\n') +
        '\nconsole.log(a, b, c)\n' +
        names.map((name) => `void import('./page-${name}')`).join('\n'),
    )
    return app
  }

  it('what the entry imports of a group is one chunk, the lazy pages stay out', async () => {
    const out = (await build(config(lazyApp(), { build: { write: false } }))) as { output: Chunk[] }
    const entry = out.output.find((file) => file.isEntry)
    // The engines in one chunk; Vite's preload helper in another, apart from the entry's own module.
    const names = entry?.imports?.map((name) => name.replace(/-[\w-]{8}\.js$/, '')).toSorted()
    expect(names).toEqual(['assets/engines', 'assets/initial'])
    const engines = out.output.find((file) => file.fileName.startsWith('assets/engines-'))
    expect(engines?.code).not.toContain('page')
  })

  it('what only a lazy page takes from a first-load module stays out, with no circle', async () => {
    const app = makeApp('parts')
    const files = {
      // An engine that reads a helper of no group, which would sit in `initial` and close a circle.
      'node_modules/d3-a/package.json':
        '{ "name": "d3-a", "module": "index.js", "sideEffects": false }',
      'node_modules/d3-a/index.js':
        "export { used } from './used.js'\nexport { unused } from './unused.js'\n",
      'node_modules/d3-a/used.js':
        "import { help } from 'helper'\nexport const used = help('used')\n",
      'node_modules/d3-a/unused.js':
        "import { extra } from './extra.js'\nexport const unused = extra + 'unused-part'\n",
      'node_modules/d3-a/extra.js': "export const extra = 'extra-part'\n",
      'node_modules/helper/package.json': '{ "name": "helper", "module": "index.js" }',
      'node_modules/helper/index.js': 'export const help = (value) => `helped ${value}`\n',
      // In the first load; the part of it nobody there calls still names what the lazy page takes.
      'src/own.ts': [
        "import { help } from 'helper'",
        "import { used } from 'd3-a'",
        "import { unused } from '../node_modules/d3-a/unused.js'",
        'export const own = help(used)',
        'export const later = () => unused',
        '',
      ].join('\n'),
      'src/lazy.ts': "import { unused } from 'd3-a'\nconsole.log(unused)\n",
      'src/main.tsx':
        "import { used } from 'd3-a'\nimport { own } from './own'\nconsole.log(used, own)\nvoid import('./lazy')\n",
    }
    for (const [file, code] of Object.entries(files)) {
      mkdirSync(dirname(join(app.dir, file)), { recursive: true })
      writeFileSync(join(app.dir, file), code)
    }
    const out = (await build(config(app, { build: { write: false } }))) as { output: Chunk[] }
    const chunks = new Map(out.output.map((file) => [file.fileName, file]))
    const first = new Set(out.output.filter((file) => file.isEntry).map((file) => file.fileName))
    for (const name of first) for (const dep of chunks.get(name)?.imports ?? []) first.add(dep)
    const code = [...first].map((name) => chunks.get(name)?.code).join('\n')
    expect(code).toContain('helped')
    expect(code).not.toContain('extra-part')
    const circle = (name: string, path: readonly string[]): boolean =>
      path.includes(name) ||
      (chunks.get(name)?.imports ?? []).some((dep) => circle(dep, [...path, name]))
    expect([...chunks.keys()].filter((name) => circle(name, []))).toEqual([])
  })

  it('the build manifest keeps the entry, with its own modules', async () => {
    const app = lazyApp()
    // A lazy page that awaits (so no group takes it) and loads its own part lazily shares Vite's
    // preload helper with the entry from outside the groups.
    writeFileSync(join(app.dir, 'src/deep.ts'), "import { a } from 'd3-a'\nconsole.log(a)\n")
    appendFileSync(
      join(app.dir, 'src/page-a.ts'),
      "\nawait Promise.resolve()\nvoid import('./deep')\n",
    )
    await build(config(app, { build: { manifest: true } }))
    const manifest = JSON.parse(read(app.dir, 'dist/.vite/manifest.json')) as Record<
      string,
      { isEntry?: boolean; imports?: string[] }
    >
    const entries = Object.entries(manifest).filter(([, record]) => record.isEntry)
    expect(entries.map(([key]) => key)).toEqual(['index.html'])
  })

  it('an entry that awaits a lazy page at the top level still runs', async () => {
    const app = makeApp('parts')
    const files = {
      'src/shared.ts': "export const shared = 'booted'\n",
      'src/page.ts':
        "import { shared } from './shared'\nexport const render = () => console.log(shared)\n",
      // The await sits below the entry, which only imports it.
      'src/boot.ts':
        "import { shared } from './shared'\nconst page = await import('./page')\nconsole.log(shared)\npage.render()\n",
      // CommonJS with a top-level return, which an ES parser rejects, and the word await.
      'src/legacy.cjs': '// no await here\nif (!globalThis.window) return\n',
      'src/main.tsx': "import './legacy.cjs'\nimport './boot'\n",
    }
    for (const [file, code] of Object.entries(files)) writeFileSync(join(app.dir, file), code)

    // Without the preload helper, which needs a document, the built entry runs in bun.
    const out = (await build(config(app, { build: { modulePreload: false } }))) as {
      output: Chunk[]
    }
    const entry = out.output.find((file) => file.isEntry)
    const run = Bun.spawnSync(['bun', join(app.dir, 'dist', entry?.fileName ?? '')], {
      timeout: 10_000,
    })
    expect(run.stdout.toString()).toBe('booted\nbooted\n')
  })

  it('a rolldown release candidate, which ignores tags, gets the vendor groups alone', () => {
    const [main] = basalt() as { configEnvironment: (...args: unknown[]) => unknown }[]
    const split = (rolldownVersion: string): string =>
      JSON.stringify(
        main?.configEnvironment.call(
          { meta: { rolldownVersion } },
          'client',
          {},
          { command: 'build' },
        ),
      )
    expect(split('1.2.6')).toContain('$initial')
    expect(split('1.0.0-rc.9')).not.toContain('$initial')
  })
})

describe('table tiers', () => {
  it('an app importing basalt-ui/table and not table.css builds with the tier sheet', async () => {
    const app = makeApp('table', [...PARTS_PEERS, '@tanstack/react-table'])
    const out = (await build(config(app, { build: { write: false } }))) as {
      output: { type: string; fileName: string; source?: string | Uint8Array }[]
    }
    const css = out.output
      .filter((file) => file.fileName.endsWith('.css'))
      .map((file) => String(file.source))
      .join('\n')
    expect(css).toContain('basalt.table')
  })

  it('without basalt() the same app ships no tier sheet', async () => {
    const app = makeApp('table', [...PARTS_PEERS, '@tanstack/react-table'])
    const out = (await build(config(app, { build: { write: false }, plugins: [] }))) as {
      output: { fileName: string }[]
    }
    expect(out.output.some((file) => file.fileName.endsWith('.css'))).toBe(false)
  })
})

describe('prose sheet', () => {
  it('an app importing Prose from basalt-ui/page builds with the prose sheet', async () => {
    const app = makeApp('prose')
    const out = (await build(config(app, { build: { write: false } }))) as {
      output: { type: string; fileName: string; source?: string | Uint8Array }[]
    }
    const css = out.output
      .filter((file) => file.fileName.endsWith('.css'))
      .map((file) => String(file.source))
      .join('\n')
    expect(css).toContain('.basalt-prose h3')
  })

  it('an app importing only partView from basalt-ui/ai builds with the prose sheet', async () => {
    const app = makeApp('ai')
    expect(await builtCss(app)).toContain('.basalt-prose h3')
  })
})

/** `vault-view` under node_modules: it renders basalt parts, the app only imports it. */
const installView = (app: App, manifest: Record<string, unknown>): void => {
  const dir = join(app.dir, 'node_modules/vault-view')
  mkdirSync(join(dir, 'dist'), { recursive: true })
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({
      name: 'vault-view',
      type: 'module',
      exports: './dist/index.js',
      ...manifest,
    }),
  )
  writeFileSync(
    join(dir, 'dist/index.js'),
    "import { Prose as ArticleLayout } from 'basalt-ui/page'\nimport * as cards from 'basalt-ui/cards'\nexport const NoteView = [ArticleLayout, cards]\n",
  )
  writeFileSync(join(app.dir, 'package.json'), '{ "dependencies": { "vault-view": "1.0.0" } }')
  writeFileSync(
    join(app.dir, 'src/main.tsx'),
    "import { NoteView } from 'vault-view'\nconsole.log(NoteView)\n",
  )
}

const builtCss = async (app: App): Promise<string> => {
  const out = (await build(config(app, { build: { write: false } }))) as {
    output: { fileName: string; source?: string | Uint8Array }[]
  }
  return out.output
    .filter((file) => file.fileName.endsWith('.css'))
    .map((file) => String(file.source))
    .join('\n')
}

/** The package files the written sheet scans, relative to its `src`. */
const sourced = (app: App, root = app.dir): string[] =>
  [...read(root, '.basalt/sources.css').matchAll(/^@source ".*\/basalt-ui\/src\/([^"]+)";$/gm)].map(
    ([, path]) => path ?? '',
  )

describe('an installed package composing basalt-ui', () => {
  it('builds with its content classes and the prose sheet, with no import from the app', async () => {
    const app = makeApp('prose')
    installView(app, { peerDependencies: { 'basalt-ui': '^3.0.0' } })
    expect(await builtCss(app)).toContain('.basalt-prose h3')
    const sources = read(app.dir, '.basalt/sources.css')
    expect(sources).toContain('@source "../node_modules/basalt-ui/src/cards/index.tsx";')
    expect(sources).toContain('@source "../node_modules/basalt-ui/src/page/index.ts";')
  })

  it('is read when it ships minified', async () => {
    const app = makeApp('prose')
    installView(app, { peerDependencies: { 'basalt-ui': '^3.0.0' } })
    writeFileSync(
      join(app.dir, 'node_modules/vault-view/dist/index.js'),
      'import{Prose as e}from"basalt-ui/page";import*as t from"basalt-ui/table";const n=()=>import(`basalt-ui/ui/accordion`);export{e as NoteView,t,n};',
    )
    await build(config(app, { build: { write: false } }))
    expect(sourced(app)).toEqual([
      'core/cn-theme.ts',
      'core/cn.ts',
      'core/disabled-click.ts',
      'core/value-keys.ts',
      'page/index.ts',
      'table/index.ts',
      'ui/accordion.tsx',
    ])
  })

  it('is not read without the basalt-ui peer', async () => {
    const app = makeApp('prose')
    installView(app, {})
    expect(await builtCss(app)).not.toContain('.basalt-prose h3')
    expect(read(app.dir, '.basalt/sources.css')).not.toContain('basalt-ui/src/cards')
  })
})

describe('seed gate', () => {
  it('an unchanged digest builds; a bumped one fails naming basalt-ui sync', async () => {
    const app = makeApp('parts')
    eject(app, 'button')
    await build(config(app))

    const manifest = readManifest(app)
    const row = manifest.ejected['src#button'] as Record<string, unknown>
    manifest.ejected['src#button'] = { ...row, seedDigest: '0'.repeat(64) }
    writeManifest(app, manifest)
    const message = await failure(build(config(app)))
    expect(message).toContain('src/components/ui/button.tsx')
    expect(message).toContain('Run: basalt-ui sync')
  })

  it('skips origin local, which records no digest', async () => {
    const app = makeApp('parts')
    eject(app, 'button')
    const manifest = readManifest(app)
    const row = manifest.ejected['src#button'] as Record<string, unknown>
    manifest.ejected['src#button'] = { ...row, seedDigest: null, origin: 'local' }
    writeManifest(app, manifest)
    await build(config(app))
  })
})

describe('eject config', () => {
  it('a no-ejects fixture gets no alias, no ssr.noExternal and no optimizeDeps.exclude from basalt()', async () => {
    const app = makeApp('parts')
    const resolved = await resolveConfig(config(app), 'build')
    const without = await resolveConfig({ ...config(app), plugins: [] }, 'build')
    const seen = basaltConfig(resolved)
    expect(seen.alias).toEqual([])
    expect(seen.exclude).toEqual([])
    expect(seen.noExternal).toBeUndefined()
    expect(resolved.ssr.noExternal).toEqual(without.ssr.noExternal)
    expect(resolved.optimizeDeps.exclude).toEqual(without.optimizeDeps.exclude)
    expect(resolved.resolve.alias).toEqual(without.resolve.alias)
  })

  it('an ejected fixture gets the alias, ssr.noExternal and optimizeDeps.exclude; its SSR build resolves', async () => {
    const app = makeApp('parts')
    eject(app, 'button')
    const resolved = await resolveConfig(config(app), 'build')
    const seen = basaltConfig(resolved)
    expect(seen.alias).toEqual(['/^basalt-ui\\/ui\\/button$/'])
    expect(resolved.resolve.alias.find((a) => String(a.find).includes('button'))?.replacement).toBe(
      join(app.dir, 'src/components/ui/button.tsx'),
    )
    expect(seen.noExternal).toEqual(['basalt-ui'])
    expect(seen.exclude).toContain('basalt-ui/cards')
    expect(seen.exclude).toContain('basalt-ui/core/cn')
    expect(seen.exclude).toContain('basalt-ui/page')

    await build(config(app, { build: { ssr: 'src/entry-server.tsx', outDir: 'dist-ssr' } }))
    const server = (await import(
      pathToFileURL(join(app.dir, 'dist-ssr/entry-server.js')).href
    )) as {
      render: () => string
    }
    const html = server.render()
    // The npm composite renders the LOCAL button: the alias reached code inside node_modules.
    const saveBar = /<div data-slot="save-bar">(.*?)<\/div>/.exec(html)?.[1] ?? ''
    expect(saveBar).toContain(EDIT)
    expect(html.split(EDIT).length - 1).toBe(2)
  }, 60_000)
})

/** The app's sheet compiled by Tailwind over `.basalt/sources.css`. */
async function tailwindCss(app: App): Promise<string> {
  const linked = join(app.dir, 'node_modules/tailwindcss')
  if (!existsSync(linked)) {
    symlinkSync(join(import.meta.dir, '../../node_modules/tailwindcss'), linked)
  }
  writeFileSync(
    join(app.dir, 'tw.html'),
    '<!doctype html><html><head><link rel="stylesheet" href="./tw.css"></head><body><div class="flex p-4"></div></body></html>\n',
  )
  writeFileSync(
    join(app.dir, 'tw.css'),
    '@import "tailwindcss";\n@import "./.basalt/sources.css";\n',
  )
  const out = (await build(
    config(app, {
      build: { write: false, rollupOptions: { input: join(app.dir, 'tw.html') } },
      plugins: [tailwindcss(), basalt()],
    }),
  )) as { output: { type: string; fileName: string; source?: string | Uint8Array }[] }
  return out.output
    .filter((chunk) => chunk.type === 'asset' && chunk.fileName.endsWith('.css'))
    .map((chunk) => String(chunk.source))
    .join('\n')
}

/** A library outside the app's `node_modules`, linked at `linkAt`, whose source imports an accordion. */
function linkLibrary(name: string, linkAt: string): void {
  const dir = join(scratchDir('basalt-lib-'), name)
  mkdirSync(join(dir, 'src'), { recursive: true })
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name }))
  writeFileSync(join(dir, 'src/view.tsx'), `import { Accordion } from 'basalt-ui/ui/accordion'\n`)
  mkdirSync(dirname(linkAt), { recursive: true })
  symlinkSync(dir, linkAt)
}

function declare(dir: string, names: string[]): void {
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ dependencies: Object.fromEntries(names.map((n) => [n, '*'])) }),
  )
}

describe('.basalt/sources.css', () => {
  it('a build lists each file the app reaches, byte-identically, and no directory', async () => {
    const app = makeApp('parts')
    await build(config(app))
    const first = read(app.dir, '.basalt/sources.css')
    await build(config(app))
    expect(read(app.dir, '.basalt/sources.css')).toBe(first)

    const files = sourced(app)
    for (const file of ['cards/index.tsx', 'core/cn.ts', 'ui/button.tsx']) {
      expect(files).toContain(file)
    }
    expect(files.filter((file) => !/\.tsx?$/.test(file))).toEqual([])
    expect(files).not.toContain('ui/accordion.tsx')
    expect(first.split('\n')[1]).toBe('@source not "../node_modules/basalt-ui/src";')
    expect(first.match(/@source not "\.\.\/node_modules/g)).toHaveLength(1)
  })

  it('the dev server lists the directories and @source not for each unused ui module', async () => {
    const app = makeApp('parts')
    const server = await createServer(
      config(app, {
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true },
      }),
    )
    await server.close()
    const first = read(app.dir, '.basalt/sources.css')

    const ui = '../node_modules/basalt-ui/src/ui'
    expect(first).toContain(`@source "${ui}";`)
    expect(first).toContain('@source "../node_modules/basalt-ui/src/cards";')
    expect(first).toContain('@source "../node_modules/basalt-ui/src/core";')
    expect(first).not.toContain(`@source not "${ui}/button.*";`)
    for (const unused of ['accordion', 'dialog', 'select', 'tabs']) {
      expect(first).toContain(`@source not "${ui}/${unused}.*";`)
    }
  })

  it('scans a core module only an app file imports', async () => {
    const app = makeApp('parts')
    writeFileSync(join(app.pkg, 'src/core/menu-rows.ts'), "export const ROW = 'pt-[71px]'\n")
    expect((await tailwindCss(app)).includes('71px')).toBe(false)
    writeFileSync(
      join(app.dir, 'src/rows.ts'),
      "import { ROW } from 'basalt-ui/core/menu-rows'\nexport const row = ROW\n",
    )
    expect((await tailwindCss(app)).includes('71px')).toBe(true)
  })

  it('leaves the tooling a config imports out', async () => {
    const app = makeApp('parts')
    mkdirSync(join(app.pkg, 'src/vite'))
    writeFileSync(join(app.pkg, 'src/vite/index.ts'), 'export const basalt = 1\n')
    writeFileSync(join(app.dir, 'vite.config.ts'), "import { basalt } from 'basalt-ui/vite'\n")
    await build(config(app))
    expect(sourced(app).filter((file) => file.startsWith('vite/'))).toEqual([])
  })

  it('ships no class of a sibling the app does not reach', async () => {
    const app = makeApp('parts')
    writeFileSync(join(app.pkg, 'src/cards/unused.tsx'), "export const own = 'pt-[73px]'\n")
    appendFileSync(join(app.pkg, 'src/cards/index.tsx'), "\nexport const own = 'pt-[74px]'\n")
    const css = await tailwindCss(app)
    expect(css.includes('74px')).toBe(true)
    expect(css.includes('73px')).toBe(false)
  })

  it('follows a relative import that leaves the root, file by file', async () => {
    const app = makeApp('parts')
    const web = join(app.dir, 'web')
    mkdirSync(join(web, 'src'), { recursive: true })
    mkdirSync(join(app.dir, 'shared'))
    writeFileSync(join(web, 'index.html'), '<script type="module" src="/src/main.ts"></script>\n')
    writeFileSync(
      join(web, 'src/main.ts'),
      "import words from '../../shared/words.json'\nimport { view } from '../../shared/view.js'\nconsole.log(words, view)\n",
    )
    writeFileSync(join(app.dir, 'shared/words.json'), '{}\n')
    writeFileSync(join(app.dir, 'shared/view.ts'), "export { panel as view } from './panel'\n")
    writeFileSync(
      join(app.dir, 'shared/panel.ts'),
      "import { Accordion } from 'basalt-ui/ui/accordion'\nexport const panel = Accordion\n",
    )
    writeFileSync(join(app.dir, 'shared/unused.ts'), "import 'basalt-ui/ui/dialog'\n")
    await build(config(app, { root: web }))
    expect(sourced(app, web)).toContain('ui/accordion.tsx')
    expect(sourced(app, web)).not.toContain('ui/dialog.tsx')
  })

  it('follows a lazy import and a barrel re-export, and no sibling of the part', async () => {
    const app = makeApp('prose')
    writeFileSync(
      join(app.pkg, 'src/page/index.ts'),
      "export { Facts } from './facts'\nexport { Other } from './other'\n",
    )
    writeFileSync(join(app.pkg, 'src/page/facts.ts'), "export const Facts = 'facts'\n")
    writeFileSync(join(app.pkg, 'src/page/other.ts'), "export const Other = 'other'\n")
    writeFileSync(
      join(app.dir, 'src/main.tsx'),
      "import { Facts } from 'basalt-ui/page'\nconsole.log(Facts, () => import('basalt-ui/ui/accordion'))\n",
    )
    await build(config(app))
    expect(sourced(app)).toEqual([
      'core/cn-theme.ts',
      'core/cn.ts',
      'core/disabled-click.ts',
      'core/value-keys.ts',
      'page/facts.ts',
      'ui/accordion.tsx',
    ])
  })

  it('scans a linked workspace library', async () => {
    const app = makeApp('parts')
    linkLibrary('ui-lib', join(app.dir, 'node_modules/ui-lib'))
    declare(app.dir, [])
    await build(config(app))
    expect(sourced(app)).not.toContain('ui/accordion.tsx')

    declare(app.dir, ['ui-lib'])
    await build(config(app))
    expect(sourced(app)).toContain('ui/accordion.tsx')
  })

  it('never lists an npm copy, and reads a nested root from the package above it', () => {
    const app = makeApp('parts')
    const linked = join(app.dir, 'node_modules/ui-lib')
    linkLibrary('ui-lib', linked)
    const copy = join(app.dir, 'node_modules/npm-lib')
    mkdirSync(copy, { recursive: true })
    writeFileSync(join(copy, 'package.json'), JSON.stringify({ name: 'npm-lib' }))
    declare(app.dir, ['ui-lib', 'npm-lib'])
    mkdirSync(join(app.dir, 'client'))
    expect(workspaceLibraries(join(app.dir, 'client'))).toEqual([realpathSync(linked)])
  })

  it('excludes the npm copy of an ejected module', async () => {
    const app = makeApp('parts')
    appendFileSync(join(app.pkg, 'src/ui/accordion.tsx'), "\nexport const own = 'pt-[72px]'\n")
    writeFileSync(join(app.dir, 'src/more.ts'), "import 'basalt-ui/ui/accordion'\n")
    expect((await tailwindCss(app)).includes('72px')).toBe(true)
    eject(app, 'accordion')
    const local = join(app.dir, 'src/components/ui/accordion.tsx')
    writeFileSync(local, readFileSync(local, 'utf8').replace('pt-[72px]', 'pt-[75px]'))
    const css = await tailwindCss(app)
    expect(css.includes('72px')).toBe(false)
    expect(css.includes('75px')).toBe(true)
    expect(read(app.dir, '.basalt/sources.css')).toContain(
      '@source not "../node_modules/basalt-ui/src/ui/accordion.*";',
    )
  })

  it('excludes the placed preset files: their strings are not Tailwind candidates', async () => {
    const app = makeApp('parts')
    await build(config(app))
    const sources = read(app.dir, '.basalt/sources.css')
    expect(sources).toContain('@source not "../.stylelintrc.basalt.json";')
    expect(sources).toContain('@source not "../.oxlintrc.basalt.json";')
  })

  it('the built CSS is the same with and without the stylelint preset inside the Vite root', async () => {
    const app = makeApp('parts')
    const without = await tailwindCss(app)
    expect(without).toContain('.flex')
    await Bun.write(join(app.dir, '.stylelintrc.basalt.json'), renderStylelintConfig())
    expect(await tailwindCss(app)).toBe(without)
  }, 60_000)

  it('a stale file is rewritten', async () => {
    const app = makeApp('parts')
    await build(config(app))
    const fresh = read(app.dir, '.basalt/sources.css')
    writeManifest(app, readManifest(app))
    await Bun.write(join(app.dir, '.basalt/sources.css'), '@source "../stale";\n')
    await build(config(app))
    expect(read(app.dir, '.basalt/sources.css')).toBe(fresh)
  })
})

describe('head', () => {
  it('index.html carries the theme script once and no inline anti-FOUC style', async () => {
    const app = makeApp('parts')
    await build(config(app))
    const html = read(app.dir, 'dist/index.html')
    expect(html.split(themeScript()).length - 1).toBe(1)
    expect(html).not.toContain('<style')
    expect(html).not.toContain('data-basalt-boot')
    expect(html.indexOf('<meta charset="UTF-8"')).toBeLessThan(html.indexOf('<script'))
    expect(html).toContain('<meta name="theme-color" media="(prefers-color-scheme: light)"')
  })

  it('with app it emits the manifest, its link and the declared icons', async () => {
    const app = makeApp('parts')
    await build(
      config(
        app,
        {},
        {
          app: { name: 'Fixture', icons: [{ src: '/favicon.svg', sizes: 'any', rel: 'icon' }] },
        },
      ),
    )
    const html = read(app.dir, 'dist/index.html')
    expect(html).toContain('<link rel="manifest" href="/site.webmanifest">')
    expect(html).toContain('<link rel="icon" sizes="any" href="/favicon.svg">')
    const manifest = JSON.parse(read(app.dir, 'dist/site.webmanifest')) as Record<string, unknown>
    expect(manifest['name']).toBe('Fixture')
    expect(manifest['icons']).toEqual([{ src: '/favicon.svg', sizes: 'any' }])
  })

  it('app.statusBarStyle sets the iOS status-bar meta, and the default stays "default"', async () => {
    const styled = makeApp('parts')
    await build(
      config(styled, {}, { app: { name: 'Fixture', statusBarStyle: 'black-translucent' } }),
    )
    const tag = /<meta name="apple-mobile-web-app-status-bar-style"[^>]*>/g
    const set = read(styled.dir, 'dist/index.html').match(tag) ?? []
    expect(set).toEqual([
      '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
    ])

    const plain = makeApp('parts')
    await build(config(plain, {}, { app: { name: 'Fixture' } }))
    const unset = read(plain.dir, 'dist/index.html').match(tag) ?? []
    expect(unset).toEqual(['<meta name="apple-mobile-web-app-status-bar-style" content="default">'])
  })

  it('under a base, the service worker falls back to the shell it precached there', async () => {
    const app = makeApp('parts')
    await build(config(app, { base: '/v3/' }, { app: { name: 'Fixture', serviceWorker: true } }))
    const sw = read(app.dir, 'dist/sw.js')
    const fallback = /createHandlerBoundToURL\("([^"]+)"\)/.exec(sw)?.[1] ?? ''
    expect(inWorker(fallback)).toBe('/v3/index.html')
    // workbox throws on a fallback it did not precache, and the worker never installs.
    expect(sw).toContain(`"url": ${JSON.stringify(fallback)}`)
  }, 60_000)

  it("serviceWorker: 'shell' emits a worker over the built assets and registers it", async () => {
    const app = makeApp('parts')
    await build(config(app, { base: '/v3/' }, { app: { name: 'Fixture', serviceWorker: 'shell' } }))
    expect(read(app.dir, 'dist/index.html')).toContain('serviceWorker.register("/v3/sw.js")')

    const origin = 'https://app.test'
    const handlers: Record<string, (event: unknown) => void> = {}
    const stores = new Map<string, Map<string, unknown>>([
      ['basalt-shell:/v3/:old', new Map()],
      ['basalt-shell:/:other-app', new Map()],
    ])
    let online = true
    const net = async (input: string | { url: string }) => {
      if (!online) throw new TypeError('offline')
      const url = typeof input === 'string' ? input : input.url
      return { ok: true, redirected: false, url }
    }
    const caches = {
      keys: async () => [...stores.keys()],
      delete: async (key: string) => stores.delete(key),
      open: async (key: string) => {
        const store = stores.get(key) ?? new Map<string, unknown>()
        stores.set(key, store)
        return {
          addAll: async (urls: string[]) => urls.forEach((url) => store.set(url, { url })),
          put: async (url: string, response: unknown) => void store.set(url, response),
          match: async (url: string) => store.get(url),
        }
      },
    }
    const self = {
      location: new URL(`${origin}/v3/sw.js`),
      clients: { claim: async () => {} },
      addEventListener: (type: string, handler: (event: unknown) => void) => {
        handlers[type] = handler
      },
    }
    new Function('self', 'caches', 'fetch', read(app.dir, 'dist/sw.js'))(self, caches, net)

    const run = async (type: string, request?: object): Promise<unknown> => {
      let answer: Promise<unknown> | undefined
      const take = (promise: Promise<unknown>) => (answer = promise)
      handlers[type]?.({ request, waitUntil: take, respondWith: take })
      return answer === undefined ? 'untouched' : await answer
    }
    const get = (path: string, mode = 'cors') => ({ method: 'GET', mode, url: `${origin}${path}` })

    await run('install')
    await run('activate')
    expect([...stores.keys()]).not.toContain('basalt-shell:/v3/:old')
    expect([...stores.keys()]).toContain('basalt-shell:/:other-app')

    online = false
    const html = read(app.dir, 'dist/index.html')
    const script = /src="(\/v3\/assets\/[^"]+\.js)"/.exec(html)?.[1] ?? 'no script'
    expect(await run('fetch', get(script))).toEqual({ url: `${origin}${script}` })
    expect(await run('fetch', get('/v3/deep/route', 'navigate'))).toMatchObject({
      url: `${origin}/v3/`,
    })
    expect(await run('fetch', get('/api/state'))).toBe('untouched')
    expect(await run('fetch', get('/api/state', 'navigate'))).toBe('untouched')
    expect(await run('fetch', { ...get(script), method: 'POST' })).toBe('untouched')
  })

  it('injects the viewport meta with viewport-fit=cover and no zoom lock of its own; the boot script adds the iOS clause', async () => {
    const app = makeApp('parts')
    await build(config(app))
    const html = read(app.dir, 'dist/index.html')
    expect(html).toContain('name="viewport"')
    expect(html).toContain('content="width=device-width, initial-scale=1, viewport-fit=cover"')
    const meta = /<meta[^>]*name="viewport"[^>]*>/.exec(html)?.[0] ?? ''
    expect(meta).not.toMatch(/maximum-scale|user-scalable/)
    // iOS and iPadOS get `maximum-scale=1` at runtime from the inlined boot script, never in the markup.
    expect(html).toContain('maximum-scale=1')
    expect(html).not.toContain('user-scalable')
  })

  it('themeScript.file ships the script as a file, no inline script, under a base', async () => {
    const app = makeApp('parts')
    await build(
      config(app, { base: '/v3/' }, { themeScript: { file: true, key: 'console-theme' } }),
    )
    const html = read(app.dir, 'dist/index.html')
    const src = /<script src="\/v3\/(basalt-theme\.[0-9a-f]{8}\.js)"\s*><\/script>/.exec(html)?.[1]
    expect(src).toBeDefined()
    expect(html).not.toContain('vite-ignore')
    expect(html).not.toMatch(/<script>/)
    expect(html).not.toContain('localStorage')
    const file = read(app.dir, `dist/${src ?? ''}`)
    expect(file).toBe(themeScript({ key: 'console-theme' }))
    expect(html.indexOf('<script src')).toBeLessThan(html.indexOf('type="module"'))
  })

  it('themeScript.file takes a directory under the out dir', async () => {
    const app = makeApp('parts')
    await build(
      config(
        app,
        { base: '/v3/' },
        { themeScript: { file: 'assets/theme', key: 'console-theme' } },
      ),
    )
    const html = read(app.dir, 'dist/index.html')
    const src =
      /<script src="\/v3\/(assets\/theme\/basalt-theme\.[0-9a-f]{8}\.js)"\s*><\/script>/.exec(
        html,
      )?.[1]
    expect(src).toBeDefined()
    expect(read(app.dir, `dist/${src ?? ''}`)).toBe(themeScript({ key: 'console-theme' }))
  })

  it('themeScript.file refuses a directory outside the out dir', () => {
    const app = makeApp('parts')
    expect(() => config(app, {}, { themeScript: { file: '../outside' } })).toThrow(
      'must stay inside',
    )
  })

  it('themeScript: false leaves the script out', async () => {
    const app = makeApp('parts', PARTS_PEERS)
    await build(config(app, {}, { themeScript: false, themeColor: false }))
    const html = read(app.dir, 'dist/index.html')
    expect(html).not.toContain(themeScript())
    expect(html).not.toContain('theme-color')
  })
})

describe('codeLanguages', () => {
  /** An app over the real grammar module, placed in the fixture package. */
  function grammarApp(): App {
    const app = makeApp('parts', [...PARTS_PEERS, '@shikijs/langs'])
    mkdirSync(join(app.pkg, 'src/content'), { recursive: true })
    cpSync(
      join(import.meta.dirname, '../content/grammars.ts'),
      join(app.pkg, 'src/content/grammars.ts'),
    )
    writeFileSync(
      join(app.dir, 'src/main.tsx'),
      "import { LANG_LOADERS } from '../node_modules/basalt-ui/src/content/grammars'\nconsole.log(LANG_LOADERS)\n",
    )
    return app
  }

  const grammarChunks = async (app: App, options?: BasaltOptions): Promise<string[]> => {
    const out = (await build(config(app, { build: { write: false } }, options))) as {
      output: { moduleIds?: string[] }[]
    }
    return out.output
      .flatMap((chunk) => chunk.moduleIds ?? [])
      .flatMap((id) => /@shikijs\/langs\/dist\/([\w-]+)\.mjs$/.exec(id)?.[1] ?? [])
      .toSorted()
  }

  it('ships only the declared grammars, and all of them without the option', async () => {
    const app = grammarApp()
    expect(await grammarChunks(app, { codeLanguages: ['sql', 'sh'] })).toEqual([
      'shellscript',
      'sql',
    ])
    expect(await grammarChunks(app)).toContain('typescript')
  })

  it('takes a fence alias and fails on a name with no grammar', () => {
    expect(grammarKeys(['ts', 'shell'])).toEqual(['bash', 'sh', 'typescript', 'zsh'])
    expect(() => basalt({ codeLanguages: ['cobol'] })).toThrow('no grammar for "cobol"')
  })

  /** What the dev optimizer's copy of the plugin serves in place of the grammar module. */
  const swapped = async (app: App, codeLanguages: string[]): Promise<string> => {
    const resolved = await resolveConfig(config(app, {}, { codeLanguages }), 'serve')
    const plugins = [resolved.optimizeDeps.rolldownOptions?.plugins].flat(3) as {
      name?: string
      load?: (id: string) => string | null
    }[]
    const swap = plugins.find((plugin) => plugin?.name?.startsWith('basalt:code-languages('))
    const module = swap?.load?.(join(app.pkg, 'dist/content/grammars.js'))
    if (typeof module !== 'string') throw new Error('the dep optimizer does not swap the grammars')
    return module
  }

  it('narrows the dep optimizer too, which pre-bundles basalt-ui for the dev server', async () => {
    const module = await swapped(grammarApp(), ['sql'])
    expect(module).toContain("import('@shikijs/langs/sql')")
    expect(module).not.toContain('typescript')
  })

  it('highlights bash, sh and zsh with the loaders it writes for them', async () => {
    const app = grammarApp()
    const file = join(app.dir, 'generated-grammars.mjs')
    writeFileSync(file, await swapped(app, ['bash']))
    const { LANG_LOADERS } = (await import(pathToFileURL(file).href)) as {
      LANG_LOADERS: Record<string, () => Promise<unknown>>
    }
    for (const lang of ['bash', 'sh', 'zsh']) {
      const highlighter = await createHighlighterCore({
        themes: [import('@shikijs/themes/github-dark-default')],
        langs: [LANG_LOADERS[lang]?.() as LanguageInput],
        engine: createJavaScriptRegexEngine(),
      })
      const html = highlighter.codeToHtml('echo "hi"', { lang, theme: 'github-dark-default' })
      expect(new Set(html.match(/color:#[0-9A-Fa-f]{6}/g)).size).toBeGreaterThan(1)
    }
  })

  it('bundles basalt-ui for SSR only with the option', async () => {
    const app = grammarApp()
    const resolved = (options?: BasaltOptions) => resolveConfig(config(app, {}, options), 'build')
    expect((await resolved({ codeLanguages: ['sql'] })).ssr.noExternal).toEqual(['basalt-ui'])
    expect((await resolved()).ssr.noExternal).not.toEqual(['basalt-ui'])
  })
})
