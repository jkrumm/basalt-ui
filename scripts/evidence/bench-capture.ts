/* oxlint-disable no-console -- CLI entry point: progress goes to the terminal */
/**
 * `make bench` — the human reference bench: ten landing pages shot with `basalt-ui shot --landing / --film`.
 * The screenshots and frames stay in the gitignored `.design-parity/bench/<date>/<slug>/`; only the numbers
 * and slugs reach `docs/archive/landing/bench.json`. Look-only: the run opens the origins listed in
 * `bench-pages.json` and nothing else. Sequential, one page at a time, with a pause between pages. A page
 * that fails is logged and replaced by the next entry of `reserve`; the file is written only when ten pages
 * have been read.
 *
 *   make bench                        # today's folder
 *   make bench BENCH_DATE=2026-12-15  # a fresh folder (shot refuses an existing out dir)
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { shot } from '../../packages/basalt-ui/src/cli/shot'
import { SHOT_METRICS } from '../../packages/basalt-ui/src/cli/shot/types'
import type { ShotMetrics } from '../../packages/basalt-ui/src/cli/shot/types'
import { IMG_BENCH, REPO_ROOT } from './paths'

type BenchPage = { slug: string; url: string; source: string }
type BenchList = { pages: BenchPage[]; reserve: BenchPage[] }
type Words = {
  screens: number[]
  maxWindow: number
  page: number
  ratio: number
  h2px: number | null
}
type Measured = { slug: string; words: Words; film: { time: number; scroll: number } }

const TARGET = 10
const PAUSE_MS = 600
/**
 * Chrome's low-end device mode, for the bench's peak memory: a heavy landing page keeps a smaller tile and image
 * cache (~230 MiB less) and screenshots the same pixels. The page reads `navigator.deviceMemory` as 2.
 */
const CHROME_ARGS = ['--enable-low-end-device-mode']
const LIST_FILE = join(import.meta.dirname, 'bench-pages.json')
const OUT_FILE = join(REPO_ROOT, 'docs/archive/landing/bench.json')

const isDesktop = (viewport: string): boolean => Number(viewport.split('x')[0]) >= 1024

/** The desktop, light-scheme reading of the landing route, and its film. */
function measure(slug: string, metrics: ShotMetrics): Measured | string {
  const page = metrics.pages?.find(
    (p) => p.route === '/' && p.scheme === 'light' && isDesktop(p.viewport),
  )
  const film = metrics.film?.find((f) => f.route === '/')
  // A page that reads no prose words is unrendered or blocked: it is replaced from reserve, never kept as zeros.
  if (!page?.words || page.words.page === 0) return 'no prose words read on the landing route'
  if (!film) return 'no film reading on the landing route'
  const { words } = page
  return {
    slug,
    words: {
      screens: words.screens,
      maxWindow: words.maxWindow.words,
      page: words.page,
      ratio: words.picture.ratio,
      h2px: words.sections.find((s) => s.h2px !== null)?.h2px ?? null,
    },
    film: { time: film.timeFramesDistinct, scroll: film.scrollFramesMoved },
  }
}

async function capture(entry: BenchPage, root: string): Promise<Measured | string> {
  const out = relative(REPO_ROOT, join(root, entry.slug))
  let code: number
  try {
    code = await shot(
      ['/', '--base', entry.url, '--landing', '/', '--film', '--states', 'rest', '--out', out],
      REPO_ROOT,
      { chromeArgs: CHROME_ARGS },
    )
  } catch (error) {
    return `shot threw: ${error instanceof Error ? error.message : String(error)}`
  }
  const file = join(root, entry.slug, SHOT_METRICS)
  if (!existsSync(file)) return `no metrics written (shot exit ${code})`
  if (code !== 0) return `shot exit ${code}`
  const metrics = JSON.parse(readFileSync(file, 'utf8')) as ShotMetrics
  return measure(entry.slug, metrics)
}

const median = (xs: number[]): number => {
  const sorted = xs.toSorted((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const hi = sorted[mid] ?? 0
  return sorted.length % 2 === 1 ? hi : ((sorted[mid - 1] ?? 0) + hi) / 2
}
const medianOrNull = (xs: (number | null)[]): number | null => {
  const present = xs.filter((x): x is number => x !== null)
  return present.length > 0 ? median(present) : null
}

const date = process.env['BENCH_DATE'] ?? new Date().toISOString().slice(0, 10)
if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
  throw new Error(`BENCH_DATE must be yyyy-mm-dd, got "${date}"`)
const root = join(IMG_BENCH, date)
if (existsSync(root)) {
  throw new Error(
    `${relative(REPO_ROOT, root)} exists: set BENCH_DATE to a new day (every run writes a fresh folder)`,
  )
}

const list = JSON.parse(readFileSync(LIST_FILE, 'utf8')) as BenchList
const queue = [...list.pages, ...list.reserve]
const kept: Measured[] = []
const failed: string[] = []
for (const entry of queue) {
  if (kept.length === TARGET) break
  console.log(`bench ${entry.slug} (${entry.url})`)
  const result = await capture(entry, root)
  if (typeof result === 'string') {
    failed.push(`${entry.slug}: ${result}`)
    console.log(`  failed: ${result}`)
  } else {
    kept.push(result)
    console.log(
      `  words.maxWindow ${result.words.maxWindow}, film time ${result.film.time}, scroll ${result.film.scroll}`,
    )
  }
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
}

if (kept.length < TARGET) {
  console.error(
    `only ${kept.length} of ${TARGET} pages read; nothing written. Failed:\n${failed.map((f) => `  ${f}`).join('\n')}`,
  )
  process.exitCode = 1
} else {
  const bench = {
    pages: kept.map(({ slug, words, film }) => ({ slug, words, film })),
    median: {
      words: {
        maxWindow: median(kept.map((k) => k.words.maxWindow)),
        page: median(kept.map((k) => k.words.page)),
        ratio: median(kept.map((k) => k.words.ratio)),
        h2px: medianOrNull(kept.map((k) => k.words.h2px)),
      },
      film: {
        time: median(kept.map((k) => k.film.time)),
        scroll: median(kept.map((k) => k.film.scroll)),
      },
    },
  }
  writeFileSync(OUT_FILE, JSON.stringify(bench, null, 2) + '\n')
  execFileSync('bun', ['fmt', '--no-script', OUT_FILE], { cwd: REPO_ROOT, stdio: 'inherit' })
  console.log(`wrote ${relative(REPO_ROOT, OUT_FILE)}; shots in ${relative(REPO_ROOT, root)}/`)
  if (failed.length > 0) console.log(`replaced:\n${failed.map((f) => `  ${f}`).join('\n')}`)
}
