/** `--film` in real Chrome: what moves reads as moving, and a still page as still, a tall one included. */
import { afterAll, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { buildBoard } from './board'
import { capture } from './capture'
import type { PwBrowser } from './playwright'
import { ShotError, resolvePlaywright, withBrowser } from './playwright'
import { FILM_ANCHOR, FOLD_ANCHOR, parseViewport } from './types'
import type { ViewportSpec } from './types'

/** Stripes of differing widths, so no two scroll positions of a page look alike. */
const STRIPES = Array.from(
  { length: 60 },
  (_, i) => `<div style="height:50px;width:${(i + 1) * 20}px;background:#000"></div>`,
).join('')
const page = (body: string, css = ''): string =>
  `<!doctype html><style>body{margin:0}${css}</style><main data-shot=page>${body}</main>`
const BOX = 'style="width:400px;height:300px;background:#00f"'

const FIXTURES: Record<string, string> = {
  '/keyframe': page(
    `<div class=slide ${BOX}></div>`,
    '@keyframes slide{to{transform:translateX(900px)}}.slide{animation:slide 2s linear both}',
  ),
  '/still': page(`<div ${BOX}></div>`),
  '/tall': page(STRIPES),
  // A block below the fold that starts its animation when it enters the viewport.
  '/enter': page(
    `<div style="height:1100px"></div><div id=late ${BOX}></div><div style="height:2000px"></div>
     <script>new IntersectionObserver(([e], io) => {
       if (e.isIntersecting) { e.target.className = 'go'; io.disconnect() }
     }).observe(document.getElementById('late'))</script>`,
    '@keyframes slide{to{transform:translateX(900px)}}.go{animation:slide 1.5s linear both}',
  ),
  // The `reveal` utility as it compiles.
  '/reveal': page(
    `<div style="height:1100px"></div><div class=reveal ${BOX}></div><div style="height:2000px"></div>`,
    `@keyframes enter{from{opacity:0;transform:translateY(20px)}}
     @media (prefers-reduced-motion: no-preference){@supports (animation-timeline: view()){
     .reveal{animation-name:enter;animation-duration:auto;animation-timing-function:linear;animation-fill-mode:both;
     animation-timeline:view();animation-range:entry 0% entry 35%}}}`,
  ),
  // A tagged picture whose color changes at 2 s: its live frames differ.
  '/paint': page(
    '<div data-shot-picture class=paint style="width:400px;height:300px"></div>',
    '@keyframes paint{0%,40%{background:#00f}40.5%,100%{background:#f00}}.paint{animation:paint 5s linear both}',
  ),
  // A tagged picture that never changes.
  '/still-picture': page(`<div data-shot-picture ${BOX}></div>`),
  // A banner that grows at 1 s and pushes the card below it down: a layout shift with no input.
  '/shift': page(
    `<div id=banner></div><div style="width:1200px;height:400px;background:#0f0"></div>
     <script>setTimeout(() => { document.getElementById('banner').style.height = '80px' }, 1000)</script>`,
  ),
  // Red only under reduced motion: what every shot that is not a film frame must see.
  '/calm': page(
    '<div id=box style="width:400px;height:300px"></div>',
    '#box{background:#00f}@media (prefers-reduced-motion: reduce){#box{background:#f00}}',
  ),
}

const pw = resolvePlaywright(process.cwd())
const out = mkdtempSync(join(tmpdir(), 'basalt-film-'))
afterAll(() => rmSync(out, { recursive: true, force: true }))

/** One round over `route` in real Chrome; `null` when no Chrome can start here. */
async function round(route: string, film: boolean, landing: string[] = [route], into?: string) {
  if (!pw) {
    if (process.env['CI']) throw new Error('no Playwright to run the real-Chrome tests in CI')
    return null
  }
  // node:http, not Bun.serve: the unit-test preload replaces the global Response with happy-dom's.
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'text/html')
    res.end(FIXTURES[req.url ?? ''] ?? '')
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const dir = mkdtempSync(join(out, 'round-'))
  const log: string[] = []
  try {
    const result = await withBrowser<PwBrowser, Awaited<ReturnType<typeof capture>>>(
      pw,
      (browser) =>
        capture({
          browser,
          base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
          routes: [route],
          viewports: [parseViewport('1440x900') as ViewportSpec],
          states: ['rest'],
          pngDir: dir,
          landing,
          ...(film && { filmDir: into ?? join(dir, 'film') }),
          settleMs: 0,
          log: (line) => void log.push(line),
        }),
    )
    return { ...result, dir, log }
  } catch (error) {
    if (error instanceof ShotError && !process.env['CI']) return null
    throw error
  } finally {
    server.close()
  }
}

const filmOf = async (route: string) => {
  const run = await round(route, true)
  if (!run) return null
  const [film] = run.film ?? []
  expect(film?.route).toBe(route)
  expect(film?.frames.map((f) => `${f.kind} ${f.at}`)).toEqual([
    ...[0, 150, 300, 600, 900, 1500].map((at) => `time ${at}`),
    ...[450, 900, 1350, 1800].map((at) => `scroll ${at}`),
  ])
  return film ?? null
}

describe('shot --film', () => {
  test('a load animation reads as distinct time frames and is listed', async () => {
    const film = await filmOf('/keyframe')
    if (!film) return
    expect(film.timeFramesDistinct).toBeGreaterThanOrEqual(5)
    expect(film.animations).toContainEqual({
      name: 'slide',
      kind: 'css-animation',
      delay: 0,
      duration: 2000,
    })
  }, 60_000)

  test('a page with no animation reads one time frame', async () => {
    const film = await filmOf('/still')
    if (!film) return
    expect(film.timeFramesDistinct).toBe(1)
    expect(film.animations).toEqual([])
  }, 60_000)

  test('a tall still page does not pass the scroll half by being tall', async () => {
    const film = await filmOf('/tall')
    if (!film) return
    const scrolls = film.frames.filter((f) => f.kind === 'scroll')
    expect(new Set(scrolls.map((f) => f.hash)).size).toBe(4)
    expect(film.scrollFramesMoved).toBe(0)
    expect(film.scrollLinkedMoved).toBe(0)
  }, 60_000)

  test('an animation that starts on entering the viewport moves a scroll pair', async () => {
    const film = await filmOf('/enter')
    if (!film) return
    expect(film.scrollFramesMoved).toBeGreaterThanOrEqual(1)
  }, 60_000)

  test('a scroll-driven reveal is read from the DOM', async () => {
    const film = await filmOf('/reveal')
    if (!film) return
    expect(film.scrollLinkedMoved).toBeGreaterThanOrEqual(1)
  }, 60_000)

  test('the live window reads a tagged picture that changes, and not one that stays still', async () => {
    const moving = await filmOf('/paint')
    const still = await filmOf('/still-picture')
    if (!moving || !still) return
    expect(moving.live?.picture).not.toBeNull()
    expect(moving.live?.frames.map((f) => f.at)).toEqual([0, 1000, 2500, 5000])
    expect(new Set(moving.live?.frames.map((f) => f.hash)).size).toBeGreaterThan(1)
    expect(still.live?.frames).toHaveLength(4)
    expect(new Set(still.live?.frames.map((f) => f.hash)).size).toBe(1)
  }, 120_000)

  test('the live window reads the layout shift of a banner that pushes the content down', async () => {
    const film = await filmOf('/shift')
    if (!film) return
    const jump = film.live?.jumps.find((j) => j.value >= 0.01)
    expect(jump?.at).toBeGreaterThanOrEqual(900)
    expect(jump?.node).toMatch(/^div/)
  }, 60_000)

  test('without the flag there is no film, and the first screen has reduced motion', async () => {
    const plain = await round('/calm', false)
    const filmed = await round('/calm', true)
    if (!plain || !filmed) return
    expect(plain).not.toHaveProperty('film')
    expect(existsSync(join(plain.dir, 'film'))).toBe(false)
    const fold = (run: typeof plain): Buffer[] =>
      readdirSync(run.dir)
        .filter((f) => f.includes(FOLD_ANCHOR) && f.includes('__light__1440x900__'))
        .map((f) => readFileSync(join(run.dir, f)))
    // The film's context leaves the other shots alone, and it did see the page with motion on.
    expect(fold(filmed)).toEqual(fold(plain))
    const [still] = fold(plain)
    expect(
      readFileSync(join(filmed.dir, 'film', readdirSync(join(filmed.dir, 'film'))[0]!)),
    ).not.toEqual(still)
  }, 90_000)

  test('a film that fails is its own error, on the board, beside the first screens', async () => {
    const run = await round('/still', true, ['/still'], '/dev/null/film')
    if (!run) return
    const failed = run.shots.filter((s) => s.status === 'error')
    expect(failed.map((s) => [s.name, s.scheme, s.viewport])).toEqual([
      [FILM_ANCHOR, 'light', '1440x900'],
    ])
    expect(failed[0]?.note).toStartWith('film failed: ')
    const folds = run.shots.filter((s) => s.name === FOLD_ANCHOR && s.viewport === '1440x900')
    expect(folds.map((s) => s.status)).toEqual(['ok', 'ok'])
    const board = buildBoard({
      version: 1,
      generatedAt: '',
      base: '',
      routes: ['/still'],
      viewports: ['1800x1200'],
      schemes: ['light', 'dark'],
      states: ['rest'],
      scale: [],
      anchors: [],
      shots: run.shots,
    })
    expect(board).toContain('<p class="bad">film failed: ')
    expect(board).not.toContain('<h3>_film</h3>')
  }, 60_000)

  test('a round with no route that sells logs a line and writes no film', async () => {
    const run = await round('/still', true, [])
    if (!run) return
    expect(run).not.toHaveProperty('film')
    expect(existsSync(join(run.dir, 'film'))).toBe(false)
    expect(run.log.filter((line) => line.includes('--film'))).toHaveLength(1)
  }, 60_000)
})
