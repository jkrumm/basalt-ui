/** The build sheet of a standalone site, its own `node_modules` below its root, compiled by Tailwind. */
import { afterAll, describe, expect, it } from 'bun:test'
import {
  appendFileSync,
  cpSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { build } from 'vite'

import { cleanup, makeApp } from '../../test/fixtures/vite/harness'
import { writeSources } from '../vite/sources'
import { renderSiteSources } from './sources'

afterAll(cleanup)

describe('the build sheet of a standalone site', () => {
  it('ships every class of a reached file and none of an unreached sibling', async () => {
    const { dir, pkg } = makeApp('parts')
    const own = (file: string, px: number): void =>
      appendFileSync(join(pkg, 'src', file), `\nexport const own${px} = 'pt-[${px}px]'\n`)
    // The fixture package ships no static parts and no `static.css`.
    cpSync(join(import.meta.dir, '../css'), join(pkg, 'src/css'), { recursive: true })
    const manifest = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')) as {
      exports: Record<string, string>
    }
    manifest.exports['./static.css'] = './src/css/static.css'
    writeFileSync(join(pkg, 'package.json'), JSON.stringify(manifest))
    mkdirSync(join(pkg, 'src/static'), { recursive: true })
    // Reached: a part, a static part and a primitive `static.css` sources itself.
    own('cards/index.tsx', 71)
    own('static/article-layout.tsx', 72)
    own('ui/table.tsx', 73)
    // Unreached, each beside a reached one.
    own('cards/unused.tsx', 81)
    own('static/bento.tsx', 82)
    own('ui/alert.tsx', 83)

    writeSources(
      dir,
      renderSiteSources({
        outFile: join(dir, '.basalt/sources.css'),
        pkgRoot: pkg,
        keys: [],
        tags: false,
        tokenSheets: [],
        modules: [
          { specifier: 'basalt-ui/cards', names: '*' },
          { specifier: 'basalt-ui/static/article-layout', names: '*' },
          { specifier: 'basalt-ui/ui/table', names: '*' },
        ],
      }),
    )
    symlinkSync(
      join(import.meta.dir, '../../node_modules/tailwindcss'),
      join(dir, 'node_modules/tailwindcss'),
    )
    writeFileSync(join(dir, 'tw.html'), '<link rel="stylesheet" href="./.basalt/sources.css">\n')
    const out = (await build({
      root: dir,
      configFile: false,
      logLevel: 'silent',
      plugins: [tailwindcss()],
      build: { write: false, rollupOptions: { input: join(dir, 'tw.html') } },
    })) as { output: { fileName: string; source?: string | Uint8Array }[] }
    const css = out.output
      .filter((chunk) => chunk.fileName.endsWith('.css'))
      .map((chunk) => String(chunk.source))
      .join('\n')

    const shipped = [71, 72, 73, 81, 82, 83].filter((px) => css.includes(`${px}px`))
    expect(shipped).toEqual([71, 72, 73])
  }, 60_000)
})
