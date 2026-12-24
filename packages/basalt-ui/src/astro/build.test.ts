import { describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { injectPageScripts, partsOf, removeUnusedBundles, unusedBundles } from './build'

const page = (body: string, head = '<script>boot()</script>'): string =>
  `<!doctype html><html><head>${head}</head><body>${body}</body></html>`

function site(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'basalt-build-'))
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(root, name, '..'), { recursive: true })
    writeFileSync(join(root, name), text)
  }
  return root
}

describe('partsOf', () => {
  it('reads the duty each part serves from its markup', () => {
    expect(partsOf(page('<p>Nothing to run.</p>'))).toEqual([])
    expect(partsOf(page('<button data-basalt-scheme="dark"></button>'))).toEqual(['scheme'])
    expect(partsOf(page('<button data-basalt-accent="violet"></button>'))).toEqual(['accent'])
    expect(partsOf(page('<button data-basalt-copy=""></button>'))).toEqual(['copy'])
    expect(partsOf(page('<div data-basalt-tabs=""></div>'))).toEqual(['tabs'])
    expect(partsOf(page('<nav data-basalt-nav=""></nav>'))).toEqual(['nav'])
    expect(partsOf(page('<img data-basalt-eager="">'))).toEqual(['picture'])
    expect(partsOf(page('<div data-basalt-index=""></div>'))).toEqual(['index'])
  })

  it('gives a page with a diagram its duty', () => {
    expect(partsOf(page('<section data-basalt-diagram=""></section>'))).toEqual(['diagram'])
  })

  it('gives a page with a client-only island every duty: nothing of that island is in the markup', () => {
    const html = page(
      '<astro-island uid="x" client="only" component-url="/_astro/c.js"></astro-island>',
    )
    expect(partsOf(html)).toEqual([
      'scheme',
      'accent',
      'copy',
      'tabs',
      'nav',
      'picture',
      'follow',
      'motion',
      'index',
      'days',
    ])
  })
})

describe('injectPageScripts', () => {
  it('leaves a page with no part at the boot and adds only the needed duties to the others', () => {
    const root = site({
      'index.html': page('<h1>Hi</h1><p>One paragraph.</p>'),
      'docs/index.html': page('<div data-basalt-tabs=""></div>'),
    })
    const injected = injectPageScripts(root)
    expect(injected).toEqual([join(root, 'docs/index.html')])
    expect(readFileSync(join(root, 'index.html'), 'utf8')).toBe(
      page('<h1>Hi</h1><p>One paragraph.</p>'),
    )
    const docs = readFileSync(join(root, 'docs/index.html'), 'utf8')
    expect(docs).toContain('data-basalt-js')
    expect(docs).not.toContain('data-basalt-copy')
    expect(docs).not.toContain('data-basalt-scheme')
    expect(docs.indexOf('boot()')).toBeLessThan(docs.indexOf('data-basalt-js'))
  })
})

describe('unusedBundles', () => {
  const files = {
    'index.html': page(
      '<astro-island renderer-url="/_astro/client.AAA.js" component-url="/_astro/Counter.BBB.js"></astro-island>',
    ),
    '_astro/client.AAA.js': 'import "./react.CCC.js"',
    '_astro/Counter.BBB.js': 'export{}',
    '_astro/react.CCC.js': 'export{}',
    '_astro/orphan.DDD.js': 'import "./react.CCC.js"',
    '_astro/orphan.DDD.js.map': '{}',
    'app.css': 'a{}',
  }

  it('finds the bundles no page reaches, through the imports of the ones it does', () => {
    const root = site(files)
    expect(unusedBundles(root)).toEqual([join(root, '_astro/orphan.DDD.js')])
  })

  it('finds the client runtime of a site with no island', () => {
    const root = site({ 'index.html': page('<p>Hi</p>'), '_astro/client.AAA.js': 'export{}' })
    expect(removeUnusedBundles(root)).toEqual([join(root, '_astro/client.AAA.js')])
    expect(existsSync(join(root, '_astro/client.AAA.js'))).toBe(false)
  })

  it('removes the bundle and its map and keeps the rest', () => {
    const root = site(files)
    removeUnusedBundles(root)
    expect(existsSync(join(root, '_astro/orphan.DDD.js'))).toBe(false)
    expect(existsSync(join(root, '_astro/orphan.DDD.js.map'))).toBe(false)
    expect(existsSync(join(root, '_astro/react.CCC.js'))).toBe(true)
    expect(existsSync(join(root, '_astro/client.AAA.js'))).toBe(true)
  })
})
