import { afterAll, describe, expect, it, spyOn } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { CRAWLERS, llmsTxt, robotsTxt, writeCrawlFiles, writeSitemapXml } from './crawl'
import type { CrawlBuild } from './crawl'
import { basaltAstro } from './index'

const scratch = mkdtempSync(join(tmpdir(), 'basalt-crawl-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

function folder(files: Record<string, string>): string {
  const root = mkdtempSync(join(scratch, 'case-'))
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), text)
  }
  return root
}

const page = (title: string, description: string, head = ''): string =>
  `<!doctype html><html><head><title>${title} | Acme</title><meta name="description" content="${description}"><meta property="og:site_name" content="Acme">${head}</head><body></body></html>`

const dist = (): string =>
  folder({
    'index.html': page('Home', 'Acme &amp; what it does.'),
    'about/index.html': page('About', 'Who we are.'),
    'docs/index.html': page(
      'Docs',
      'Redirect.',
      '<meta http-equiv="refresh" content="0;url=/docs/start">',
    ),
    // What `Astro.redirect` writes: no `<head>` at all.
    'old/index.html':
      '<!doctype html><title>Redirecting to: /about</title><meta http-equiv="refresh" content="0;url=/about"><body></body>',
    'docs/agents/index.html': page(
      'Agents',
      'For agents.',
      '<link rel="canonical" href="https://acme.test/docs/agents/">',
    ),
    'guides/first-steps/index.html': page(
      'First steps',
      'It&#39;s a start.',
      '<meta property="article:published_time" content="2026-01-02T00:00:00.000Z">',
    ),
    'hidden/index.html': page('Hidden', 'No.', '<meta name="robots" content="noindex">'),
    'room/a/index.html': page('Room', 'Private.'),
    '404.html': page('Not found', 'No.'),
  })

const project = (): string =>
  folder({
    'src/docs/docs/index.md': '---\ntitle: Docs\n---\n\nRedirecting.\n',
    'src/docs/docs/coding.md':
      '---\ntitle: Agents\nslug: docs/agents\n---\n\n# Agents\n\nPaste this.\n',
    'src/guides/First Steps.mdx':
      "---\ntitle: First steps\ndate: 2026-01-05\n---\n\nimport { Tag } from '../Tag'\nexport const x = 1\n\nBegin here.\n\n```ts\nimport { kept } from 'x'\n```\n",
    'src/guides/draft.mdx': '---\ntitle: Draft\n---\n\nNot built.\n',
    'src/guides/_notes.md': 'Never a page.\n',
  })

const build = (more: Partial<CrawlBuild> = {}): CrawlBuild => ({
  options: {
    disallow: ['/room'],
    llms: true,
    twins: { 'src/docs': '/', 'src/guides': '/guides/' },
  },
  outDir: dist(),
  root: project(),
  site: 'https://acme.test',
  sitemap: true,
  today: '2026-03-04',
  ...more,
})

describe('a twin of an MDX page', () => {
  const twin = (mdx: string, html: string): string => {
    const run = build({
      options: { twins: { src: '/' } },
      outDir: folder({ 'a/index.html': page('A', 'A.').replace('</body>', `${html}</body>`) }),
      root: folder({ 'src/a.mdx': mdx }),
    })
    writeCrawlFiles(run)
    return readFileSync(join(run.outDir, 'a.md'), 'utf8')
  }

  it('shows in prose what the built page shows, and keeps code as written', () => {
    const text = twin(
      'It ships {facts.ids.length} rules of its own. The median moved from {BEFORE} to {AFTER} out of 100.\n\n- Total: **{total}**\n{/* note */}\n\n<Table rows={ROWS} />\n\nWrite `{name}`.\n\n```ts\nconst a = { b }\n```\n',
      '<p>It ships <!-- -->31 rules of its own. The median moved from 82 to 91 out of 100.</p><ul><li>Total: <strong>7</strong></li></ul>',
    )
    expect(text).toContain(
      'It ships 31 rules of its own. The median moved from 82 to 91 out of 100.',
    )
    expect(text).toContain('- Total: **7**')
    expect(text).not.toContain('note')
    expect(text).not.toContain('<Table')
    expect(text).toContain('Write `{name}`.\n\n```ts\nconst a = { b }')
  })

  it('drops the tags and keeps the words a figure, a picture and a wrapper show', () => {
    const text = twin(
      '<div className="mx-auto max-w-90">\n  <Figure caption="The menu bar panel">\n    <Shot name="panel" alt="A list of {three} messages" />\n  </Figure>\n</div>\n\nPress <Kbd>Mod</Kbd> <Kbd>K</Kbd>, or read <a href="/docs">the docs</a>.\n\n<Steps>\n  <Step title="Install">\n    Run it:\n\n    ```sh\n    brew install x\n    ```\n  </Step>\n  <Step title="Check">It answers.</Step>\n</Steps>\n\n<>\n<Figure caption={`${n} findings of the run`}>\n  <p>A block.</p>\n</Figure>\n</>\n',
      '<figure><figcaption>4 findings of the run</figcaption></figure>',
    )
    expect(text.slice(text.indexOf('A list'))).toBe(
      'A list of {three} messages\n\nThe menu bar panel\n\nPress Mod K, or read [the docs](/docs).\n\nInstall\n\nRun it:\n\n```sh\nbrew install x\n```\n\nCheck\n\nIt answers.\n\nA block.\n\n4 findings of the run\n',
    )
  })

  it('keeps a titled link whole and indented code indented outside a tag', () => {
    const text = twin(
      'Read <a href="/docs" title="Home">the docs</a>.\n\n<div>\n</div>\n\n    const a = 1\n    const b = 2\n',
      '',
    )
    expect(text).toEndWith('Read Home [the docs](/docs).\n\n    const a = 1\n    const b = 2\n')
  })

  it('dedents a child line that also closes its tag', () => {
    expect(twin('<Step title="Install">\n    Run it.</Step>\n', '')).toEndWith(
      'Install\n\nRun it.\n',
    )
  })

  it('leaves out, with a warning, an attribute the page shows no words for', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(twin('<Figure caption={words.panel}>\n  Text.\n</Figure>\n', '')).toEndWith(
        '\n\nText.\n',
      )
      expect(warn.mock.calls.flat().join('\n')).toContain('caption={words.panel}')
    } finally {
      warn.mockRestore()
    }
  })

  it('writes the rows of a table part and the word an inline part draws', () => {
    const table = (caption: string, head: string, rows: string): string =>
      `<table data-slot="table" class="[&>*]:x">${caption && `<caption>${caption}</caption>`}<thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`
    const text = twin(
      `Rows:\n\n<StaticTable\n  head={['Plan', 'Seats']}\n  rows={PLANS}\n/>\n\n<SiteDataTable label="Sizes" columns={COLUMNS} rows={SIZES} />\n\nIt is <ModeTag mode="static" /> here.\n\n## Cards <ModeTag mode="static" />\n\n## Cards sizes\n\n## <ModeTag mode="static" /> first\n\n# Cards <ModeTag mode="static" /> here\n`,
      [
        table('Sizes', '<th>Part</th>', '<tr><td>R&amp;D</td></tr>'),
        table(
          '',
          '<th><button>Plan</button></th><th>Seats</th>',
          '<tr><td>Team | small</td><td>10</td></tr><tr><th><a href="/b">Business</a></th><td>50<span>per year</span></td></tr>',
        ),
        '<table><tbody><tr><td>from Markdown</td></tr></tbody></table>',
        '<p>It is <span title="x"><span>Static</span></span> here.</p>',
        '<h1>Plans and here</h1><h1>Cards guide</h1><h1>Cards <span>Static</span> here</h1><nav>Cards Tables</nav><h2><a href="#c">Cards <span>Static</span></a></h2><h2>Cards sizes</h2><h2><span>Static</span> first</h2>',
      ].join(''),
    )
    expect(text).toEndWith(
      'Rows:\n\n| Plan | Seats |\n|-|-|\n| Team \\| small | 10 |\n| [Business](/b) | 50 per year |\n\nSizes\n\n| Part |\n|-|\n| R&D |\n\nIt is Static here.\n\n## Cards Static\n\n## Cards sizes\n\n## Static first\n\n# Cards Static here\n',
    )
  })

  it('takes a table no caption or head names by its order, and none when the counts differ', () => {
    const drawn = '<table data-slot="table"><tbody><tr><td>one</td></tr></tbody></table>'
    expect(twin('<Facts rows={ROWS} />\n', drawn)).toEndWith('|  |\n|-|\n| one |\n')
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(twin('Text.\n\n<Facts rows={ROWS} />\n', drawn + drawn)).toEndWith('\n\nText.\n')
      expect(warn.mock.calls.flat().join('\n')).toContain('cannot find')
    } finally {
      warn.mockRestore()
    }
  })

  it('takes tables that share a head row by their order', () => {
    const drawn = (cell: string): string =>
      `<table data-slot="table"><thead><tr><th>Plan</th></tr></thead><tbody><tr><td>${cell}</td></tr></tbody></table>`
    const tag = (rows: string): string => `<StaticTable head={['Plan']} rows={${rows}} />\n`
    expect(twin(`${tag('A')}\n${tag('B')}`, drawn('Team') + drawn('Enterprise'))).toEndWith(
      '| Plan |\n|-|\n| Team |\n\n| Plan |\n|-|\n| Enterprise |\n',
    )
  })

  it('takes no heading word from another heading when the part drew nothing', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(
        twin(
          'Intro.\n\n# <Icon name="x" /> Pricing\n',
          '<h1>Plans and Pricing</h1><h1>Pricing</h1>',
        ),
      ).toEndWith('\n\n#  Pricing\n')
    } finally {
      warn.mockRestore()
    }
  })

  it('reads a value in each item of a list', () => {
    expect(
      twin('- Rules: {n}\n- Tests: {m}\n', '<ul><li>Rules: 31</li><li>Tests: 7</li></ul>'),
    ).toContain('- Rules: 31\n- Tests: 7')
  })

  it('fails on an expression that builds elements', () => {
    expect(() => twin('{ids.map((id) => <li>{id}</li>)}\n', '<li>a</li>')).toThrow('ids.map')
  })

  it('fails on an expression the page shows no single value for', () => {
    expect(() => twin('It ships {count} rules.\n', '<p>Nothing.</p>')).toThrow('{count}')
    expect(() =>
      twin('It ships {count} rules.\n', '<p>It ships 1 rules.</p><p>It ships 2 rules.</p>'),
    ).toThrow('{count}')
  })
})

describe('robots.txt', () => {
  it('names every crawler, allows each and repeats the disallowed paths per group', () => {
    const text = robotsTxt({ disallow: ['/room'], sitemap: 'https://acme.test/sitemap-index.xml' })
    for (const agent of [...CRAWLERS, '*'])
      expect(text).toContain(`User-agent: ${agent}\nAllow: /\nDisallow: /room\n`)
    expect(text.endsWith('Sitemap: https://acme.test/sitemap-index.xml\n')).toBe(true)
    expect(robotsTxt({})).not.toContain('Disallow')
    expect(robotsTxt({})).not.toContain('Sitemap')
  })
})

const linked = (path: string) => ({
  path,
  address: `https://a.test${path}`,
  title: path,
  description: '',
})

describe('llms.txt', () => {
  it("puts a folder's pages under its heading and lists a lone page above the first one", () => {
    expect(llmsTxt('Acme', '', ['/', '/about', '/guides', '/guides/a'].map(linked))).toBe(
      '# Acme\n\n- [/](https://a.test/)\n- [/about](https://a.test/about)\n\n## Guides\n\n- [/guides](https://a.test/guides)\n- [/guides/a](https://a.test/guides/a)\n',
    )
  })
})

describe('sitemap.xml', () => {
  const indexOf = (urls: string[]): string =>
    `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
      .map((url) => `<sitemap><loc>${url}</loc></sitemap>`)
      .join('')}</sitemapindex>`

  it('copies the index the sitemap integration wrote, under the site and under its base', () => {
    for (const base of ['', '/sub']) {
      const out = dist()
      const index = indexOf([`https://acme.test${base}/sitemap-0.xml`])
      writeFileSync(join(out, 'sitemap-index.xml'), index)
      expect(writeSitemapXml(out)).toBe(true)
      expect(readFileSync(join(out, 'sitemap.xml'), 'utf8')).toBe(index)
    }
  })

  it('lists every file of a site over the sitemap entry limit', () => {
    const out = dist()
    const index = indexOf(['https://acme.test/sitemap-0.xml', 'https://acme.test/sitemap-1.xml'])
    writeFileSync(join(out, 'sitemap-index.xml'), index)
    writeSitemapXml(out)
    expect(readFileSync(join(out, 'sitemap.xml'), 'utf8').match(/<loc>/g)).toHaveLength(2)
  })

  it('writes nothing for a build with no sitemap index', () => {
    const out = dist()
    expect(writeSitemapXml(out)).toBe(false)
    expect(existsSync(join(out, 'sitemap.xml'))).toBe(false)
  })

  it("refuses to overwrite the site's own sitemap.xml", () => {
    const out = dist()
    writeFileSync(join(out, 'sitemap-index.xml'), indexOf([]))
    writeFileSync(join(out, 'sitemap.xml'), '<urlset/>')
    expect(() => writeSitemapXml(out)).toThrow('would overwrite sitemap.xml')
  })
})

describe('writeCrawlFiles', () => {
  it('writes robots.txt, llms.txt and one twin per built content page', () => {
    const b = build()
    expect(writeCrawlFiles(b)).toEqual([
      'docs/agents.md',
      'guides/first-steps.md',
      'llms.txt',
      'robots.txt',
    ])
    const read = (name: string): string => readFileSync(join(b.outDir, name), 'utf8')
    expect(read('llms.txt')).toBe(
      [
        '# Acme',
        '> Acme & what it does.',
        '- [Home](https://acme.test/): Acme & what it does.\n- [About](https://acme.test/about): Who we are.',
        '## Docs',
        '- [Agents](https://acme.test/docs/agents.md): For agents.',
        '## Guides',
        "- [First steps](https://acme.test/guides/first-steps.md): It's a start.",
      ]
        .join('\n\n')
        .concat('\n'),
    )
    expect(read('docs/agents.md')).toBe(
      '# Agents\n\nAddress: https://acme.test/docs/agents/\nBuilt: 2026-03-04\n\nPaste this.\n',
    )
    expect(read('guides/first-steps.md')).toBe(
      "# First steps\n\nAddress: https://acme.test/guides/first-steps\nDate: 2026-01-05\n\nBegin here.\n\n```ts\nimport { kept } from 'x'\n```\n",
    )
    expect(read('robots.txt')).toContain('Sitemap: https://acme.test/sitemap-index.xml')
  })

  it('writes only robots.txt when llms and twins are off, under the base path', () => {
    const b = build({ options: {}, base: '/sub', sitemap: true })
    expect(writeCrawlFiles(b)).toEqual(['robots.txt'])
    expect(readFileSync(join(b.outDir, 'robots.txt'), 'utf8')).toContain(
      'Sitemap: https://acme.test/sub/sitemap-index.xml',
    )
  })

  it('refuses to guess: no site, a folder with no page, a file the site already has', () => {
    expect(() => writeCrawlFiles(build({ site: undefined }))).toThrow('needs `site`')
    expect(() => writeCrawlFiles(build({ options: { twins: { 'src/none': '/' } } }))).toThrow(
      'no Markdown file in "src/none"',
    )
    const b = build()
    writeFileSync(join(b.outDir, 'robots.txt'), 'User-agent: *\n')
    expect(() => writeCrawlFiles(b)).toThrow('would overwrite robots.txt')
  })

  const heads = (
    pages: Record<string, string>,
    headIssues?: 'error',
  ): { run: CrawlBuild; warned: string[] } => {
    const run = build({
      options: headIssues === undefined ? {} : { headIssues },
      outDir: folder(pages),
    })
    const warned: string[] = []
    const warn = spyOn(console, 'warn').mockImplementation((line: string) => {
      warned.push(line.replace('[basalt-ui] crawl: ', ''))
    })
    try {
      writeCrawlFiles(run)
    } finally {
      warn.mockRestore()
    }
    return { run, warned }
  }

  const long = 'x'.repeat(161)
  const findings: [string, Record<string, string>, string][] = [
    [
      'a title two pages share',
      { 'a.html': page('Same', 'One.'), 'b.html': page('Same', 'Two.') },
      'repeated title "Same": /a, /b',
    ],
    [
      'a description two pages share',
      { 'a.html': page('A', 'Same.'), 'b.html': page('B', 'Same.') },
      'repeated description "Same.": /a, /b',
    ],
    ['a missing description', { 'a.html': page('A', '') }, 'missing description: /a'],
    [
      'a description over 160 characters',
      { 'a.html': page('A', long), 'b.html': page('B', 'y'.repeat(160)) },
      'description of 161 characters (over 160): /a',
    ],
  ]

  it.each(findings)('warns by default of %s and writes the files', (_, pages, finding) => {
    const { run, warned } = heads(pages)
    expect(warned).toEqual([finding])
    expect(existsSync(join(run.outDir, 'robots.txt'))).toBe(true)
  })

  it('throws every finding and writes nothing with headIssues "error"', () => {
    const out = folder({ 'a.html': page('Same', ''), 'b.html': page('Same', long) })
    const run = build({ options: { headIssues: 'error', llms: true }, outDir: out })
    expect(() => writeCrawlFiles(run)).toThrow(
      'repeated title "Same": /a, /b\nmissing description: /a\ndescription of 161 characters (over 160): /b',
    )
    expect(existsSync(join(out, 'robots.txt'))).toBe(false)
    expect(existsSync(join(out, 'llms.txt'))).toBe(false)
  })

  it('never names a noindex page', () => {
    const noindex = '<meta name="robots" content="noindex">'
    const { warned } = heads(
      { 'a.html': page('Same', 'Same.'), 'b.html': page('Same', 'Same.', noindex) },
      'error',
    )
    expect(warned).toEqual([])
  })

  it('runs from the integration: setup reads the config, build:done writes the files', async () => {
    const root = folder({
      'package.json': '{}',
      'node_modules/@tailwindcss/vite/package.json': '{"main":"index.js","type":"module"}',
      'node_modules/@tailwindcss/vite/index.js': 'export default () => null\n',
    })
    const { hooks } = basaltAstro({ crawl: {}, fonts: false, sources: false })
    type AddedIntegration = {
      hooks: Record<string, ((options: never) => unknown) | undefined> & {
        'astro:config:setup'?: (options: {
          updateConfig: (config: Record<string, unknown>) => unknown
        }) => unknown
        'astro:build:done'?: (options: { dir: URL; logger: { info: () => void } }) => unknown
      }
    }
    const added: AddedIntegration[] = []
    await hooks['astro:config:setup']({
      command: 'build',
      config: {
        root: pathToFileURL(`${root}/`),
        site: 'https://acme.test',
        integrations: [{ name: '@astrojs/starlight' }],
      },
      updateConfig: (config) =>
        added.push(...((config['integrations'] as AddedIntegration[]) ?? [])),
      injectScript: () => {},
      addClientDirective: () => {},
    })
    // Astro runs the added integration's own setup, which adds the one that copies the index.
    const [hop] = added
    await hop?.hooks['astro:config:setup']?.({
      updateConfig: (config) =>
        added.push(...((config['integrations'] as AddedIntegration[]) ?? [])),
    })
    const last = added.at(-1)
    const out = dist()
    await hooks['astro:build:done']({ dir: pathToFileURL(`${out}/`), logger: { info: () => {} } })
    expect(existsSync(join(out, 'sitemap.xml'))).toBe(false)
    // The sitemap integration's own hook runs between the two.
    writeFileSync(join(out, 'sitemap-index.xml'), '<sitemapindex/>')
    await last?.hooks['astro:build:done']?.({
      dir: pathToFileURL(`${out}/`),
      logger: { info: () => {} },
    })
    expect(readFileSync(join(out, 'sitemap.xml'), 'utf8')).toBe('<sitemapindex/>')
    expect(readFileSync(join(out, 'robots.txt'), 'utf8')).toContain(
      'Sitemap: https://acme.test/sitemap-index.xml',
    )
  })
})
