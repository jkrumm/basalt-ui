import { afterAll, describe, expect, it } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { renderToString } from 'react-dom/server'

import { SiteSearch } from '../search'
import { SiteSearchTrigger } from '../search/site-search-frame'
import { Dialog, DialogContent, DialogTrigger } from '../ui/dialog'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../ui/menu'
import { MATRIX, partsSource } from '../../scripts/gen-astro-parts'
import { basaltAstro } from './index'
import type { BasaltAstroOptions } from './index'
import { deadIslandMessage, deadIslands, deadSlots, requiredPartOf } from './islands'
import { ASTRO_PARTS } from './parts'
import { SPECULATION_HEADER, speculationRules, SPECULATION_RULES_FILE } from './speculation'
import { renderSiteSources, siteImports, tokenSheets } from './sources'

const PKG = join(import.meta.dir, '../..')
const scratch = mkdtempSync(join(tmpdir(), 'basalt-astro-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))
const tmp = (): string => mkdtempSync(join(scratch, 'case-'))

describe('ASTRO_PARTS', () => {
  it('is the matrix record: every part, its interaction and its best mode', () => {
    const want = (
      JSON.parse(readFileSync(MATRIX, 'utf8')) as { parts: Record<string, unknown>[] }
    ).parts.map(({ id, family, covers, interaction, best }) => ({
      id,
      family,
      covers,
      interaction,
      best,
    }))
    // A miss here: run bun packages/basalt-ui/scripts/gen-astro-parts.ts
    expect(ASTRO_PARTS).toEqual(want as never)
    expect(partsSource(readFileSync(MATRIX, 'utf8'))).toContain('export const ASTRO_PARTS')
  })
})

describe('the island check', () => {
  const dialog = renderToString(
    <Dialog>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent title="Details">Body</DialogContent>
    </Dialog>,
  )
  const menu = renderToString(
    <Menu>
      <MenuTrigger>More</MenuTrigger>
      <MenuContent>
        <MenuItem>One</MenuItem>
      </MenuContent>
    </Menu>,
  )

  it('finds a closed Dialog and Menu outside an island by the slot they render on the server', () => {
    expect(deadSlots(`<main>${dialog}${menu}</main>`).map((d) => d.part.id)).toEqual([
      'dialog',
      'menu',
    ])
  })

  it('finds SiteSearch outside an island, and names it in the error', () => {
    const search = renderToString(
      <SiteSearch
        label="Search"
        placeholder="Search"
        closeLabel="Close"
        allLabel="All"
        typeLabels={{}}
        emptyLabel="Empty"
        resultsLabel="Results"
        loadingLabel="Loading"
        errorLabel="Error"
      />,
    )
    const dead = deadSlots(`<header>${search}</header>`).map((d) => ({ page: '/index.html', ...d }))
    expect(dead.map((d) => d.part.id)).toEqual(['site-search'])
    expect(deadIslandMessage(dead)).toContain('SiteSearch (data-slot="site-search")')
  })

  it('passes the static button of SiteSearch.astro, which its own script wakes', () => {
    const button = renderToString(<SiteSearchTrigger label="Search" data-basalt-search="{}" />)
    expect(deadSlots(`<header>${button}</header>`)).toEqual([])
  })

  it('passes the same markup inside an astro-island, and static parts anywhere', () => {
    const page = `<astro-island uid="a">${dialog}</astro-island><div data-slot="site-menu-panel"></div><div data-slot="tabs"></div>`
    expect(deadSlots(page)).toEqual([])
  })

  it('takes the longest id: an alert-dialog slot is the alert dialog', () => {
    expect(requiredPartOf('alert-dialog-trigger')?.id).toBe('alert-dialog')
    expect(requiredPartOf('dialog-trigger')?.id).toBe('dialog')
    expect(requiredPartOf('button')).toBeUndefined()
  })

  it('fails the build at astro:build:done, naming the part, the page and the fix', async () => {
    const out = tmp()
    mkdirSync(join(out, 'about'))
    writeFileSync(join(out, 'index.html'), '<main><p>static</p></main>')
    writeFileSync(join(out, 'about/index.html'), `<main>${dialog}</main>`)
    expect(deadIslands(out).map((d) => [d.page, d.part.id])).toEqual([
      ['/about/index.html', 'dialog'],
    ])
    const done = basaltAstro().hooks['astro:build:done']
    let message = ''
    try {
      await done({ dir: new URL(`file://${out}/`), logger: { info: () => {} } })
    } catch (error) {
      message = String(error)
    }
    expect(message).toContain('Dialog (data-slot="dialog-trigger") on /about/index.html')
    expect(message).toContain('client:visible')
    expect(deadIslandMessage([])).toContain('basalt-ui: 0 part(s)')
  })
})

describe('the head scripts', () => {
  async function inlined(command: string, adapter?: unknown): Promise<string[]> {
    const scripts: string[] = []
    await basaltAstro({ sources: false, fonts: false }).hooks['astro:config:setup']({
      command,
      config: { root: new URL(`file://${join(PKG, '../../apps/playground-astro')}/`), adapter },
      updateConfig: () => {},
      addClientDirective: () => {},
      injectScript: (stage, content) => {
        if (stage === 'head-inline') scripts.push(content)
      },
    })
    return scripts
  }

  it('is the theme boot alone in a static build: the listeners ride on the pages that need them', async () => {
    const [boot] = await inlined('build')
    expect(boot).toBeDefined()
    expect(boot).not.toContain('data-basalt-js')
    expect(boot).not.toContain('data-basalt-')
    expect(boot).toContain('data-theme')
  })

  it('keeps the listeners in every head where no build pass sees the pages', async () => {
    for (const [command, adapter] of [['dev'], ['build', {}]] as const) {
      const [script] = await inlined(command, adapter)
      expect(script).toContain('data-basalt-js')
      expect(script).toContain('data-basalt-copy')
    }
  })
})

describe('one basalt-ui copy', () => {
  it('the site root that resolves basalt-ui dedupes it', async () => {
    const root = tmp()
    mkdirSync(join(root, 'node_modules/basalt-ui'), { recursive: true })
    writeFileSync(join(root, 'node_modules/basalt-ui/package.json'), '{}')
    writeFileSync(join(root, 'package.json'), '{}')
    symlinkSync(
      join(PKG, '../../apps/playground-astro/node_modules/@tailwindcss'),
      join(root, 'node_modules/@tailwindcss'),
    )
    let config: { vite?: { resolve?: { dedupe?: string[] } } } = {}
    await basaltAstro({ sources: false, fonts: false }).hooks['astro:config:setup']({
      config: { root: new URL(`file://${root}/`) },
      updateConfig: (next) => {
        config = next as typeof config
      },
      addClientDirective: () => {},
      injectScript: () => {},
    })
    expect(config.vite?.resolve?.dedupe).toEqual(['basalt-ui'])
  })
})

describe('the table tiers', () => {
  it('are imported by a site module that imports the table, and by no other', async () => {
    const root = new URL(`file://${join(PKG, '../../apps/playground-astro')}/`)
    let config: { vite?: { plugins: Record<string, unknown>[] } } = {}
    await basaltAstro({ sources: false, fonts: false }).hooks['astro:config:setup']({
      config: { root },
      updateConfig: (next) => {
        config = next as typeof config
      },
      addClientDirective: () => {},
      injectScript: () => {},
    })
    const plugin = config.vite?.plugins.find((p) => p['name'] === 'basalt-ui:table-sheet') as
      | { transform: (code: string, id: string) => { code: string } | null }
      | undefined
    expect(plugin).toBeDefined()
    const island = "import { DataTable } from 'basalt-ui/table'\n"
    expect(plugin?.transform(island, '/site/islands/Runs.tsx')?.code).toContain(
      "import 'basalt-ui/table.css'",
    )
    expect(
      plugin?.transform("import { Lines } from 'basalt-ui/charts'\n", '/site/a.tsx'),
    ).toBeNull()
  })
})

describe('.basalt/sources.css', () => {
  it('reads the closure keys the site imports, the MDX tags as their island subpath, and skips code fences', () => {
    const root = tmp()
    mkdirSync(join(root, 'src/pages'), { recursive: true })
    mkdirSync(join(root, 'src/islands'), { recursive: true })
    writeFileSync(
      join(root, 'src/pages/index.astro'),
      "---\nimport { SiteArticle } from 'basalt-ui/static'\nimport Table from 'basalt-ui/astro/mdx/DataTable.astro'\n---\n",
    )
    writeFileSync(
      join(root, 'src/islands/Counter.tsx'),
      "import { Button } from 'basalt-ui/ui/button'\nimport { Lines } from 'basalt-ui/charts'\n",
    )
    writeFileSync(
      join(root, 'src/pages/post.mdx'),
      "# Post\n\n```ts\nimport { Board } from 'basalt-ui/page'\n```\n",
    )
    expect(siteImports(join(root, 'src'))).toMatchObject({
      keys: ['charts', 'table', 'ui/button'],
      tags: true,
    })
  })

  it('sources the search palette for a site that imports SiteSearch.astro', () => {
    const root = tmp()
    mkdirSync(join(root, 'src'), { recursive: true })
    writeFileSync(
      join(root, 'src/header.astro'),
      "---\nimport SiteSearch from 'basalt-ui/astro/SiteSearch.astro'\n---\n",
    )
    expect(siteImports(join(root, 'src'))).toMatchObject({ keys: ['search'], tags: false })
  })

  it('follows the workspace libraries the site depends on, and skips their installed and built output', () => {
    const root = tmp()
    mkdirSync(join(root, 'site/src'), { recursive: true })
    mkdirSync(join(root, 'site/node_modules/@app'), { recursive: true })
    mkdirSync(join(root, 'table/src'), { recursive: true })
    for (const dir of ['dist', 'node_modules/basalt-ui', '.astro'])
      mkdirSync(join(root, 'table', dir), { recursive: true })
    writeFileSync(
      join(root, 'site/package.json'),
      JSON.stringify({ dependencies: { '@app/table': '*' } }),
    )
    writeFileSync(join(root, 'site/src/page.tsx'), "import { Lines } from 'basalt-ui/charts'\n")
    writeFileSync(join(root, 'table/package.json'), JSON.stringify({ name: '@app/table' }))
    symlinkSync(join(root, 'table'), join(root, 'site/node_modules/@app/table'))
    writeFileSync(
      join(root, 'table/src/table.tsx'),
      "import { ButtonGroup } from 'basalt-ui/ui/control-group'\n",
    )
    for (const dir of ['dist', 'node_modules/basalt-ui', '.astro'])
      writeFileSync(join(root, 'table', dir, 'out.js'), "import 'basalt-ui/ui/menu'\n")
    symlinkSync(join(root, 'table/gone.tsx'), join(root, 'table/src/old.tsx'))
    expect(siteImports(join(root, 'site/src')).keys).toEqual(['charts', 'ui/control-group'])
  })

  it("imports the site's token sheets, a shared one and a library's, never another app's", () => {
    const root = tmp()
    const put = (path: string, value: unknown = {}): void => {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), JSON.stringify(value))
    }
    put('package.json')
    put('apps/room/package.json')
    put('apps/arena/package.json')
    put('apps/site/package.json', { dependencies: { '@app/brand': '*' } })
    put('packages/brand/package.json', { name: '@app/brand' })
    mkdirSync(join(root, 'apps/site/node_modules/@app'), { recursive: true })
    symlinkSync(join(root, 'packages/brand'), join(root, 'apps/site/node_modules/@app/brand'))
    const sheets = [
      'apps/room/src/tokens.css',
      'apps/arena/tokens.css',
      'apps/site/src/tokens.css',
      'packages/brand/tokens.css',
      'styles/tokens.css',
    ]
    put('.basalt/manifest.json', { tokens: sheets.map((out) => ({ out, format: 'css' })) })
    expect(tokenSheets(join(root, 'apps/site'))).toEqual(
      sheets.slice(2).map((out) => join(root, out)),
    )
    // A site at the repo root holds the other apps' directories, not their sheets.
    expect(tokenSheets(root)).toEqual([join(root, 'styles/tokens.css')])
  })

  it('sources what a dialog island reaches, its button included, and never drops a static.css primitive', () => {
    const css = renderSiteSources({
      outFile: '/site/.basalt/sources.css',
      pkgRoot: PKG,
      keys: ['ui/dialog'],
      tags: false,
      tokenSheets: ['/site/tokens.css'],
    })
    const lines = css.split('\n')
    expect(lines[1]).toBe('@import "basalt-ui/static.css";')
    expect(lines[2]).toBe('@import "../tokens.css";')
    const excluded = lines
      .filter((l) => l.startsWith('@source not'))
      .map((l) => /ui\/([a-z-]+)\.\*/.exec(l)?.[1])
    expect(lines.some((l) => /^@source "[^"]*\/ui";$/.test(l))).toBe(true)
    expect(excluded).not.toContain('dialog')
    expect(excluded).not.toContain('button')
    expect(excluded).not.toContain('alert')
    expect(excluded).not.toContain('table')
    expect(excluded).toContain('accordion')
  })

  it('sources, for a build, the files the named parts run and not their folders', () => {
    const lines = renderSiteSources({
      outFile: '/site/.basalt/sources.css',
      pkgRoot: PKG,
      keys: ['page'],
      tags: false,
      tokenSheets: [],
      modules: [{ specifier: 'basalt-ui/page', names: ['Facts'] }],
    }).split('\n')
    const sourced = lines.filter((line) => line.startsWith('@source "'))
    expect(sourced.some((line) => /\/page\/facts\.(?:js|tsx)";$/.test(line))).toBe(true)
    expect(sourced.filter((line) => /\/page\/(?:page-bar|panel-rail)\./.test(line))).toEqual([])
  })

  it('drops, for a build, the static parts static.css sources that no import runs', () => {
    const lines = renderSiteSources({
      outFile: '/site/.basalt/sources.css',
      pkgRoot: PKG,
      keys: [],
      tags: false,
      tokenSheets: [],
      modules: [{ specifier: 'basalt-ui/static', names: ['SiteArticle'] }],
    }).split('\n')
    const cleared = lines.findIndex((line) => /^@source not "[^"]*\/(?:dist|src)";$/.test(line))
    const reached = lines.findIndex((line) =>
      /^@source "[^"]*\/static\/article-layout\./.test(line),
    )
    expect(cleared).toBeGreaterThan(-1)
    expect(reached).toBeGreaterThan(cleared)
    expect(lines.filter((line) => /\/static\/bento\./.test(line))).toEqual([])
  })
})

describe('the manifest token sheets', () => {
  it('lists the site-wide css rows and leaves a page-scoped one, a json one and a missing manifest out', () => {
    const root = tmp()
    mkdirSync(join(root, '.basalt'), { recursive: true })
    writeFileSync(
      join(root, '.basalt/manifest.json'),
      JSON.stringify({
        tokens: [
          { out: 'tokens.css', format: 'css', flags: [] },
          {
            out: 'accents.css',
            format: 'css',
            flags: ['--accents', 'violet,orange'],
            scope: 'page',
          },
          { out: 'tokens.json', format: 'json', flags: [] },
        ],
      }),
    )
    expect(tokenSheets(root)).toEqual([join(root, 'tokens.css')])
    expect(tokenSheets(tmp())).toEqual([])
  })
})

describe('the speculation rules at astro:build:done', () => {
  it('writes the rules beside the site and logs the header a host sends, when prefetch is on', async () => {
    const out = tmp()
    const logged: string[] = []
    await basaltAstro({ speculation: 'prefetch' }).hooks['astro:build:done']({
      dir: new URL(`file://${out}/`),
      logger: { info: (message) => logged.push(message) },
    })
    expect(readFileSync(join(out, SPECULATION_RULES_FILE), 'utf8')).toBe(speculationRules())
    expect(logged).toEqual([SPECULATION_HEADER])
  })

  it('writes the excluded paths as not-clauses when prefetch takes an exclude list', async () => {
    const out = tmp()
    const exclude = ['/room*', '/api/*']
    await basaltAstro({ speculation: { prefetch: { exclude } } }).hooks['astro:build:done']({
      dir: new URL(`file://${out}/`),
      logger: { info: () => {} },
    })
    const written = readFileSync(join(out, SPECULATION_RULES_FILE), 'utf8')
    expect(written).toBe(speculationRules(exclude))
    expect(written).toContain('"/room*"')
    expect(written).toContain('"/api/*"')
  })

  it('writes nothing when speculation is off, the default', async () => {
    const out = tmp()
    await basaltAstro().hooks['astro:build:done']({
      dir: new URL(`file://${out}/`),
      logger: { info: () => {} },
    })
    expect(existsSync(join(out, SPECULATION_RULES_FILE))).toBe(false)
  })
})

const writtenSheet = async (command: string, options: BasaltAstroOptions = {}, srcDir?: string) => {
  const root = tmp()
  const src = join(root, srcDir ?? 'src')
  mkdirSync(src, { recursive: true })
  writeFileSync(join(src, 'island.tsx'), "import { Facts } from 'basalt-ui/page'\n")
  // The hook resolves the site's own Tailwind plugin from its root.
  symlinkSync(join(PKG, '../../apps/playground-astro/node_modules'), join(root, 'node_modules'))
  await basaltAstro({ ...options, fonts: false }).hooks['astro:config:setup']({
    command,
    config: {
      root: new URL(`file://${root}/`),
      ...(srcDir !== undefined && { srcDir: new URL(`file://${src}/`) }),
      markdown: { processor: { name: 'satteri' } },
    },
    updateConfig: () => {},
    injectScript: () => {},
    addClientDirective: () => {},
  })
  return readFileSync(join(root, '.basalt/sources.css'), 'utf8')
}

describe('the sources sheet a command writes', () => {
  it('lists files for a build and folders for the dev server', async () => {
    expect(await writtenSheet('build')).toMatch(/@source "[^"]*\/page\/facts\.(?:js|tsx)";/)
    expect(await writtenSheet('dev')).toMatch(/@source "[^"]*\/page";/)
  })

  it("reads the site's own srcDir", async () => {
    expect(await writtenSheet('build', {}, 'site')).toMatch(/\/page\/facts\.(?:js|tsx)";/)
  })

  it('lists the files the Markdown parts run, which no import of the site names', async () => {
    const notes = /@source "[^"]*\/astro\/notes\.(?:js|ts)";/
    const markup = /@source "[^"]*\/static\/markup\.(?:js|ts)";/
    const labels = { copyLabel: 'Copy', copiedLabel: 'Copied' }
    const sheet = await writtenSheet('build', { markdown: labels })
    expect(sheet).toMatch(notes)
    expect(sheet).toMatch(markup)
    expect(await writtenSheet('build')).not.toMatch(notes)
  })
})

describe('the client directive', () => {
  it('registers client:interaction, its module beside the built file', async () => {
    const directives: { name: string; entrypoint: string }[] = []
    await basaltAstro({ sources: false, fonts: false }).hooks['astro:config:setup']({
      command: 'build',
      config: { root: new URL(`file://${join(PKG, '../../apps/playground-astro')}/`) },
      updateConfig: () => {},
      injectScript: () => {},
      addClientDirective: (directive) => {
        directives.push(directive)
      },
    })
    expect(directives.map((d) => d.name)).toEqual(['interaction'])
    expect(directives[0]?.entrypoint).toMatch(/interaction\.client\.js$/)
  })
})
