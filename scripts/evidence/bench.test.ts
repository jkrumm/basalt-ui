/**
 * Guards for the human reference bench (`make bench`): the page list, the git-ignored shot folder, the
 * committed numbers, and the look-only licence (the run never opens a gallery origin).
 */
import { describe, expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { IMG_BENCH, REPO_ROOT } from './paths'

type BenchPage = { slug: string; url: string; source: string }
type BenchList = { pages: BenchPage[]; reserve: BenchPage[] }

const GALLERIES = ['godly.website', 'recent.design', 'land-book.com', 'landdding.com']
const list = JSON.parse(
  readFileSync(join(import.meta.dirname, 'bench-pages.json'), 'utf8'),
) as BenchList
const script = readFileSync(join(import.meta.dirname, 'bench-capture.ts'), 'utf8')
const benchFile = resolve(REPO_ROOT, 'docs/archive/landing/bench.json')
const all = [...list.pages, ...list.reserve]

/** Every leaf of a JSON value, with its path. */
function leaves(value: unknown, path: string[] = []): { path: string; value: unknown }[] {
  if (value === null || typeof value !== 'object') return [{ path: path.join('.'), value }]
  return Object.entries(value).flatMap(([key, child]) => leaves(child, [...path, key]))
}

describe('bench page list', () => {
  test('ten pages and two reserve entries', () => {
    expect(list.pages).toHaveLength(10)
    expect(list.reserve).toHaveLength(2)
  })

  test('every url is an https bare origin', () => {
    for (const page of all) {
      const url = new URL(page.url)
      expect(url.protocol).toBe('https:')
      expect(url.pathname).toBe('/')
      expect(url.search).toBe('')
      expect(url.hash).toBe('')
    }
  })

  test('slugs are the hostnames with dots as dashes, and unique', () => {
    for (const page of all) {
      expect(page.slug).toBe(new URL(page.url).hostname.replaceAll('.', '-'))
    }
    expect(new Set(all.map((p) => p.slug)).size).toBe(all.length)
  })

  test('no listed origin is a gallery', () => {
    for (const page of all) {
      expect(GALLERIES).not.toContain(new URL(page.url).hostname)
    }
  })
})

describe('bench licence', () => {
  test('the shot folder is git-ignored', () => {
    const shot = join(IMG_BENCH, '2026-01-01', 'linear-app', 'png', 'landing_fold.png')
    // git check-ignore exits 0 when the path is ignored and 1 when it is not, so a throw is a failure.
    expect(() =>
      execFileSync('git', ['check-ignore', '-q', shot], { cwd: REPO_ROOT }),
    ).not.toThrow()
  })

  test('the capture script never names a gallery origin', () => {
    for (const gallery of GALLERIES) expect(script).not.toContain(gallery)
  })

  test('bench.json holds numbers and listed slugs only', () => {
    expect(existsSync(benchFile)).toBe(true)
    const bench = JSON.parse(readFileSync(benchFile, 'utf8')) as {
      pages: { slug: string }[]
    }
    const slugs = new Set(all.map((p) => p.slug))
    expect(bench.pages).toHaveLength(10)
    for (const page of bench.pages) expect(slugs.has(page.slug)).toBe(true)
    for (const { path, value } of leaves(bench)) {
      const ok =
        typeof value === 'number' ||
        value === null ||
        (typeof value === 'string' && slugs.has(value))
      expect(ok, `${path} is ${JSON.stringify(value)}`).toBe(true)
    }
  })
})
