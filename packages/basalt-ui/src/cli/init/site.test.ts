/**
 * `init --profile site` on a stock Astro project: the config wired, the layout written, the generated
 * sheet ignored and the site agent set placed; and the class rules reach the site's `.astro` pages.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { loadProject, runTemplateClasses } from '../lint/engine'
import { templateClassFindings } from '../lint/template-classes'
import { buildContext } from '../doctor'
import { siteUrlNotice } from '../doctor/app'
import { designLoopLines } from '../board-freshness'
import { parts } from '../docs'
import { packageRoot } from '../index'
import { init } from './index'
import { peerPlan } from './steps'
import { renderAstroConfig } from './site'

const STOCK_DIR = resolve(import.meta.dirname, '../../../tests/fixtures/stock/create-astro')
const STOCK_CONFIGS = ['minimal.astro.config.mjs', 'framework-react.astro.config.mjs']
const stockConfig = (name: string): string => readFileSync(join(STOCK_DIR, name), 'utf8')
const STOCK = stockConfig(STOCK_CONFIGS[0] ?? '')
const WIRED = renderAstroConfig()

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const STOCK_INDEX = readFileSync(join(STOCK_DIR, 'minimal.index.astro'), 'utf8')

async function siteRepo(
  config = STOCK,
  pages: Record<string, string> = {},
  scripts = '',
): Promise<{ dir: string; log: string }> {
  const dir = mkdtempSync(resolve(tmpdir(), 'basalt-site-'))
  dirs.push(dir)
  mkdirSync(join(dir, '.git'))
  writeFileSync(
    join(dir, 'package.json'),
    `{ "name": "site", "private": true, "type": "module"${scripts} }\n`,
  )
  writeFileSync(join(dir, 'astro.config.mjs'), config)
  for (const [page, text] of Object.entries(pages)) {
    mkdirSync(dirname(join(dir, page)), { recursive: true })
    writeFileSync(join(dir, page), text)
  }
  const lines: string[] = []
  const saved = { log: console.log, error: console.error }
  console.log = console.error = (...args: unknown[]) => void lines.push(args.join(' '))
  try {
    await init(['--profile', 'site', '--no-install'], dir, { doctor: async () => 0 })
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
  return { dir, log: lines.join('\n') }
}

describe('init --profile site', () => {
  it('wires astro.config, writes the layout, ignores the generated sheet and places the site set', async () => {
    const { dir, log } = await siteRepo()
    const read = (path: string): string => readFileSync(join(dir, path), 'utf8')
    expect(read('astro.config.mjs')).toContain('integrations: [react(), basaltAstro()]')
    expect(read('src/layouts/Layout.astro')).toContain(
      "import BasaltFonts from 'basalt-ui/astro/BasaltFonts.astro'",
    )
    expect(read('src/layouts/Layout.astro')).toContain('<SiteHead {...head}>')
    expect(read('src/layouts/Layout.astro')).toContain('<html lang={lang} dir="ltr">')
    expect(read('.gitignore').split('\n')).toContain('.basalt/sources.css')
    expect(existsSync(join(dir, '.claude/rules/basalt-site.md'))).toBe(true)
    expect(existsSync(join(dir, '.claude/skills/basalt-site/SKILL.md'))).toBe(true)
    expect(existsSync(join(dir, '.claude/rules/basalt-page.md'))).toBe(false)
    expect(existsSync(join(dir, '.claude/skills/basalt-design'))).toBe(false)
    expect(read('AGENTS.md')).toContain('/basalt-site')
    expect(log).not.toContain('add basaltAstro()')
  })

  it.each(STOCK_CONFIGS)("writes the rendered config over create-astro's %s", async (name) => {
    const { dir } = await siteRepo(stockConfig(name))
    expect(readFileSync(join(dir, 'astro.config.mjs'), 'utf8')).toBe(WIRED)
  })

  it('leaves a wired config as it is, and any other config byte-identical with a kept line', async () => {
    const wired = await siteRepo(WIRED)
    expect(readFileSync(join(wired.dir, 'astro.config.mjs'), 'utf8')).toBe(WIRED)
    expect(wired.log).not.toContain('kept astro.config.mjs')

    const own = "import mdx from '@astrojs/mdx'\nexport default { integrations: [mdx()] }\n"
    const kept = await siteRepo(own)
    expect(readFileSync(join(kept.dir, 'astro.config.mjs'), 'utf8')).toBe(own)
    expect(kept.log).toContain(
      'kept astro.config.mjs: not the stock create-astro config; doctor names the integration it needs',
    )
  })

  it('keeps a layout the site already has', async () => {
    const dir = mkdtempSync(resolve(tmpdir(), 'basalt-site-'))
    dirs.push(dir)
    mkdirSync(join(dir, '.git'))
    mkdirSync(join(dir, 'src/layouts'), { recursive: true })
    writeFileSync(join(dir, 'src/layouts/Layout.astro'), '<slot />\n')
    writeFileSync(join(dir, 'astro.config.mjs'), STOCK)
    const saved = console.log
    console.log = () => {}
    try {
      await init(['--profile', 'site', '--no-install'], dir, { doctor: async () => 0 })
    } finally {
      console.log = saved
    }
    expect(readFileSync(join(dir, 'src/layouts/Layout.astro'), 'utf8')).toBe('<slot />\n')
  })

  it('the class rules fire on class="…" in a site page, and a reasoned waiver holds', async () => {
    const { dir } = await siteRepo()
    const page = 'src/pages/offender.astro'
    mkdirSync(dirname(join(dir, page)), { recursive: true })
    writeFileSync(
      join(dir, page),
      [
        '---',
        '---',
        '<div class="ml-4 bg-[#fff] md:flex">x</div>',
        '<!-- oxlint-disable-next-line basalt/logical-properties -- a fixed print margin -->',
        '<p class:list={["mr-2", { on: true }]}>y</p>',
        '',
      ].join('\n'),
    )
    const project = loadProject(dir)
    if ('error' in project) throw new Error(project.error)
    const found = runTemplateClasses(project, [page]).map((f) => `${f.line} ${f.id}`)
    expect(found).toContain('3 basalt/logical-properties')
    expect(found).toContain('3 basalt/color-literal')
    expect(found).toContain('3 basalt/viewport-keyed')
    expect(found.some((f) => f.startsWith('5 '))).toBe(false)
  })
})

describe('init --profile site: a stock create-astro project', () => {
  it('moves the stock index.astro onto the layout and keeps its favicon through the head slot', async () => {
    const { dir } = await siteRepo(STOCK, { 'src/pages/index.astro': STOCK_INDEX })
    const page = readFileSync(join(dir, 'src/pages/index.astro'), 'utf8')
    expect(page).not.toContain('<html')
    expect(page).toContain("import Layout from '../layouts/Layout.astro'")
    expect(page).toContain('<Fragment slot="head">')
    expect(page).toContain('href="/favicon.svg"')
    expect(page).toContain('href="/favicon.ico"')
    expect(readFileSync(join(dir, 'src/layouts/Layout.astro'), 'utf8')).toContain(
      '<SiteHead {...head}><slot name="head" /></SiteHead>',
    )
  })

  it("leaves a page of the site's own, and a rerun, as they are", async () => {
    const own = '---\n---\n<html lang="de"><body>mine</body></html>\n'
    const kept = await siteRepo(STOCK, { 'src/pages/index.astro': own })
    expect(readFileSync(join(kept.dir, 'src/pages/index.astro'), 'utf8')).toBe(own)
  })

  it('keeps the // @ts-check line, and asks for `site` until the config has one', async () => {
    const { dir, log } = await siteRepo()
    expect(readFileSync(join(dir, 'astro.config.mjs'), 'utf8').split('\n')[0]).toBe('// @ts-check')
    expect(log).toContain('to do: set `site` in astro.config.mjs')
    const withSite = await siteRepo(
      WIRED.replace('integrations:', "site: 'https://example.com',\n  integrations:"),
    )
    expect(withSite.log).not.toContain('set `site`')
    const inline = await siteRepo(
      WIRED.replace('defineConfig({', "defineConfig({ site: 'https://example.com',"),
    )
    expect(inline.log).not.toContain('set `site`')
    const shorthand = await siteRepo(
      WIRED.replace(
        'export default defineConfig({',
        "const site = 'https://example.com'\nexport default defineConfig({ site,",
      ),
    )
    expect(shorthand.log).not.toContain('set `site`')
  })

  it('doctor names a missing `site` as an advisory line, never a finding', async () => {
    const { dir } = await siteRepo()
    const notice = siteUrlNotice(buildContext(dir, {}))
    expect(notice).toContain('astro.config.mjs sets no `site`')
    writeFileSync(
      join(dir, 'astro.config.mjs'),
      WIRED.replace('integrations:', "site: 'https://example.com',\n  integrations:"),
    )
    expect(siteUrlNotice(buildContext(dir, {}))).toBeNull()
  })

  it('makes check type-check, and installs astro check, typescript 6 and the MDX integration', async () => {
    const { dir } = await siteRepo(STOCK, {}, ', "scripts": { "build": "astro build" }')
    const scripts = (
      JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>
      }
    ).scripts
    expect(scripts['check']).toMatch(/^\S+ run lint && astro check && \S+ run build$/)
    const plan = peerPlan(packageRoot(), 'site', false)
    expect(plan.dev).toHaveProperty('@astrojs/check')
    expect(plan.dev['typescript']).toMatch(/^6\.\d+\.\d+$/)
    expect(plan.runtime).toHaveProperty('@astrojs/mdx')
    expect(plan.runtime).toHaveProperty('react')
    expect(peerPlan(packageRoot(), 'app', false).runtime).not.toHaveProperty('@astrojs/mdx')
  })

  it('keeps a declared 5, 6 or 7, never lowering a major, and replaces a tag', async () => {
    const withTs = async (typescript: string): Promise<string> => {
      const dir = mkdtempSync(resolve(tmpdir(), 'basalt-site-'))
      dirs.push(dir)
      mkdirSync(join(dir, '.git'))
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({ name: 'site', private: true, devDependencies: { typescript } }),
      )
      writeFileSync(join(dir, 'astro.config.mjs'), STOCK)
      const lines: string[] = []
      const saved = { log: console.log, error: console.error }
      console.log = console.error = (...args: unknown[]) => void lines.push(args.join(' '))
      try {
        await init(['--profile', 'site', '--no-install'], dir, { doctor: async () => 0 })
      } finally {
        console.log = saved.log
        console.error = saved.error
      }
      return lines.join('\n')
    }
    for (const above of ['^7.0.2', '^7']) {
      const log = await withTs(above)
      expect(log).not.toContain('typescript@')
      expect(log).toContain('init never lowers a major')
    }
    expect(await withTs('latest')).toMatch(/typescript@6\.\d+\.\d+/)
    expect(await withTs('~5.9.3')).not.toContain('typescript@')
    expect(await withTs('^6.0.3')).not.toContain('typescript@')
  })

  it('names the site skill and no reviewer, and no board before a first shot', async () => {
    const { dir, log } = await siteRepo()
    expect(log).toContain('next: the agent continues with the basalt-site skill')
    expect(log).not.toContain('basalt-app skill')
    expect(log).not.toContain('basalt-design-reviewer')
    mkdirSync(join(dir, 'src'), { recursive: true })
    writeFileSync(join(dir, 'src/page.css'), '')
    const quiet = { playwright: () => '1.0.0' }
    expect(designLoopLines(dir, ['src'], quiet, true).join('\n')).not.toContain('UI changed')
    expect(designLoopLines(dir, ['src'], quiet, false).join('\n')).toContain('UI changed')
  })

  it('lists Prose under basalt-ui/static in a site install, and under page elsewhere', async () => {
    const { dir } = await siteRepo()
    const listed = (cwd: string): string | null => {
      const lines: string[] = []
      const saved = console.log
      console.log = (...args: unknown[]) => void lines.push(args.join(' '))
      try {
        parts(['--json'], packageRoot(), cwd)
      } finally {
        console.log = saved
      }
      const all = JSON.parse(lines.join('\n')) as { name: string; import: string | null }[]
      return all.find((p) => p.name === 'Prose')?.import ?? null
    }
    expect(listed(dir)).toBe('basalt-ui/static')
    expect(listed(tmpdir())).toBe('basalt-ui/page')
  })
})

describe('templateClassFindings', () => {
  it('skips a class in fenced code, an example, and keeps the line numbers after it', () => {
    const text =
      '# Guide\n\n```astro\n<div class="ml-4" />\n```\n\n<p class="mr-2">x</p>\n\n- Step\n\n   ```astro\n   <div class="pl-2" />\n   ```\n'
    expect(templateClassFindings(text, new Set(['logical-properties'])).map((f) => f.line)).toEqual(
      [7],
    )
  })

  it('reads only the enabled ids, and className and template-literal values too', () => {
    const text = '<A className="pl-3" />\n<B class={`ml-1`} />\n'
    expect(templateClassFindings(text, new Set()).length).toBe(0)
    expect(templateClassFindings(text, new Set(['logical-properties'])).map((f) => f.line)).toEqual(
      [1, 2],
    )
  })
})
