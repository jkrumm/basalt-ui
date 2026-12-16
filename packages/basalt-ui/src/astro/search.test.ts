import { afterAll, describe, expect, it } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { basaltSearch } from './search'

const roots: string[] = []
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function site(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), 'basalt-search-'))
  roots.push(root)
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), text)
  }
  return root
}

const page = (body: string): string =>
  `<!doctype html><html lang="en"><head><title>Page</title></head><body>${body}</body></html>`
const content = (title: string): string =>
  page(`<div>zeppelin</div><main><h1>${title}</h1><p>Words about ${title}.</p></main>`)

const FIXTURE = {
  'index.html': content('Landing'),
  'docs/index.html': content('All docs'),
  'docs/install/index.html': content('Install'),
  'guides/index.html': content('All guides'),
  'guides/theming/index.html': content('Theming'),
  'articles/index.html': content('All articles'),
  'articles/tokens/index.html': content('Tokens'),
}

async function run(root: string): Promise<void> {
  await basaltSearch().hooks['astro:build:done']({
    dir: pathToFileURL(`${root}/`),
    logger: { info: () => {} },
  })
}

const entry = (root: string): { languages: Record<string, { page_count: number }> } =>
  JSON.parse(readFileSync(join(root, 'pagefind/pagefind-entry.json'), 'utf8'))

describe('basaltSearch', () => {
  it('indexes the three section pages, not the landing or a section index', async () => {
    const root = site(FIXTURE)
    await run(root)
    expect(existsSync(join(root, 'pagefind/pagefind.js'))).toBe(true)
    expect(entry(root).languages['en']?.page_count).toBe(3)
  })

  it('removes the interfaces Pagefind writes and leaves the pages as built', async () => {
    const root = site(FIXTURE)
    await run(root)
    for (const file of [
      'pagefind-ui.js',
      'pagefind-ui.css',
      'pagefind-modular-ui.js',
      'pagefind-modular-ui.css',
      'pagefind-component-ui.js',
      'pagefind-component-ui.css',
      'pagefind-highlight.js',
    ])
      expect(existsSync(join(root, 'pagefind', file))).toBe(false)
    for (const [file, html] of Object.entries(FIXTURE))
      expect(readFileSync(join(root, file), 'utf8')).toBe(html)
  })

  it('searches the main content only, filtered by type', async () => {
    const root = site({
      ...FIXTURE,
      // Loads the written index as a browser does: from a folder over HTTP. A process of its own,
      // since the suite's DOM preload replaces `fetch`.
      'query.mjs': `
        const root = import.meta.dir
        const server = Bun.serve({
          port: 0,
          fetch: (request) => new Response(Bun.file(root + new URL(request.url).pathname)),
        })
        const pagefind = await import(root + '/pagefind/pagefind.js')
        await pagefind.options({ basePath: server.url.href + 'pagefind/' })
        const found = async (word) => (await pagefind.search(word)).results.length
        console.log(JSON.stringify({
          filters: await pagefind.filters(),
          inMain: await found('words'),
          outsideMain: await found('zeppelin'),
        }))
        process.exit(0)
      `,
    })
    await run(root)
    const query = Bun.spawn([process.execPath, 'query.mjs'], { cwd: root })
    expect(await new Response(query.stdout).json()).toEqual({
      filters: { type: { article: 1, docs: 1, guide: 1 } },
      inMain: 3,
      outsideMain: 0,
    })
  })

  it('throws on a page with no main and names the file', async () => {
    const root = site({
      ...FIXTURE,
      'docs/bare/index.html': page('<!-- <main> --><script>"<main>"</script><p>No main.</p>'),
    })
    await expect(run(root)).rejects.toThrow('docs/bare/index.html')
  })

  it('skips a redirect and keeps a page that marks its own body', async () => {
    const root = site({
      'docs/old/index.html':
        '<!doctype html><title>Redirecting</title><meta http-equiv="refresh" content="0;url=/docs/new/"><body></body>',
      'docs/new/index.html': page('<div data-pagefind-body><h1>New</h1><p>Words.</p></div>'),
    })
    await run(root)
    expect(entry(root).languages['en']?.page_count).toBe(1)
  })

  it.each([
    ['file', 'ignore', ['/docs/table', '/docs/nested/deep']],
    ['file', 'never', ['/docs/table', '/docs/nested/deep']],
    ['file', 'always', ['/docs/table/', '/docs/nested/deep/']],
    ['directory', 'ignore', ['/docs/table/', '/docs/nested/deep/']],
    ['directory', 'never', ['/docs/table', '/docs/nested/deep']],
    ['preserve', 'ignore', ['/docs/table', '/docs/nested/deep/']],
  ] as const)(
    'links %s pages at the URL the site serves with trailingSlash %s',
    async (format, slash, urls) => {
      const files =
        format === 'file'
          ? { 'docs/table.html': content('Table'), 'docs/nested/deep.html': content('Deep') }
          : format === 'preserve'
            ? {
                'docs/table.html': content('Table'),
                'docs/nested/deep/index.html': content('Deep'),
              }
            : {
                'docs/table/index.html': content('Table'),
                'docs/nested/deep/index.html': content('Deep'),
              }
      const root = site({
        ...files,
        'query.mjs': `
        const root = import.meta.dir
        const server = Bun.serve({
          port: 0,
          fetch: (request) => new Response(Bun.file(root + new URL(request.url).pathname)),
        })
        const pagefind = await import(root + '/pagefind/pagefind.js')
        await pagefind.options({ basePath: server.url.href + 'pagefind/' })
        const hits = await Promise.all((await pagefind.search('words')).results.map((r) => r.data()))
        console.log(JSON.stringify(hits.map((hit) => new URL(hit.url).pathname).toSorted()))
        process.exit(0)
      `,
      })
      const integration = basaltSearch()
      integration.hooks['astro:config:done']({
        config: { trailingSlash: slash },
      })
      await integration.hooks['astro:build:done']({
        dir: pathToFileURL(`${root}/`),
        logger: { info: () => {} },
      })
      const query = Bun.spawn([process.execPath, 'query.mjs'], { cwd: root })
      expect(await new Response(query.stdout).json()).toEqual(urls.toSorted())
    },
  )

  it('leaves a related list the page marks out of the index', async () => {
    const root = site({
      ...FIXTURE,
      'docs/a/index.html': page(
        '<main><article data-pagefind-body><h1>Alpha</h1><p>Words.</p><div data-slot="article-related" data-pagefind-ignore><h3>quokka</h3></div></article></main>',
      ),
      'docs/b/index.html': content('quokka'),
      'query.mjs': `
        const root = import.meta.dir
        const server = Bun.serve({
          port: 0,
          fetch: (request) => new Response(Bun.file(root + new URL(request.url).pathname)),
        })
        const pagefind = await import(root + '/pagefind/pagefind.js')
        await pagefind.options({ basePath: server.url.href + 'pagefind/' })
        console.log(JSON.stringify({ found: (await pagefind.search('quokka')).results.length }))
        process.exit(0)
      `,
    })
    await run(root)
    const query = Bun.spawn([process.execPath, 'query.mjs'], { cwd: root })
    expect(await new Response(query.stdout).json()).toEqual({ found: 1 })
  })
})
