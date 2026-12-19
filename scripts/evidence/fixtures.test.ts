import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'
import { REPO_ROOT } from './paths'

/** The landing negative fixtures: the pages the owner rejected, kept as `basalt-ui shot` output. See docs/archive/landing/fixtures/README.md. */
const FIXTURES_DIR = join(REPO_ROOT, 'docs/archive/landing/fixtures')
const FIXTURES = ['basalt-ui-com-3.29.0', 'fpp-beta-2026-12-14'] as const

type Metrics = {
  rubric?: string
  landing?: string[]
  pages: { words?: { page?: number } }[]
  film?: { frames?: unknown }[]
  shots: { file: string | null }[]
}

const folderOf = (name: string): string => join(FIXTURES_DIR, name)

const metricsOf = (name: string): Metrics =>
  JSON.parse(readFileSync(join(folderOf(name), 'metrics.json'), 'utf8')) as Metrics

describe.each(FIXTURES)('negative fixture %s', (name) => {
  test('metrics.json is a content round of the landing route', () => {
    const metrics = metricsOf(name)
    expect(metrics.rubric).toBe('content')
    expect(metrics.landing).toEqual(['/'])
  })

  test('the words and the film frames the rubric reads are recorded', () => {
    const metrics = metricsOf(name)
    expect(metrics.pages.length).toBeGreaterThan(0)
    for (const page of metrics.pages) expect(typeof page.words?.page).toBe('number')
    expect(metrics.film?.[0]?.frames).toBeDefined()
  })

  test('every shot file that is not null exists on disk', () => {
    const files = metricsOf(name)
      .shots.map((shot) => shot.file)
      .filter((file): file is string => file !== null)
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) expect(existsSync(join(folderOf(name), file))).toBe(true)
  })

  test('no board, run record or git ignore hides the folder from the tree', () => {
    for (const leftover of ['board.html', 'last.json', '.gitignore']) {
      expect(existsSync(join(folderOf(name), leftover))).toBe(false)
    }
  })
})
