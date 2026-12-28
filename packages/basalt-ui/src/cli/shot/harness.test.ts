/**
 * Wave 37 "the harness": a hidden or tall anchor never costs a 30 s timeout, a tall anchor is
 * captured whole, fixed chrome never covers a crop, and a route with no `data-shot-states` is loud.
 * The fake-browser half pins the recorded outcomes; the real-Chrome half pins the pixels.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  capture,
  coveredInPage,
  openContext,
  pageSize,
  readFactsInPage,
  readScaleInPage,
} from './capture'
import type { PwBrowser, PwPage } from './playwright'
import { ShotError, resolvePlaywright, withBrowser } from './playwright'
import { measureAnchor } from './measure'
import { NO_STATES_NOTE, parseViewport } from './types'
import type { ShotState, ViewportSpec } from './types'

const DESKTOP = '1440x900'
const PHONE = '390x844'
const specs = (...labels: string[]): ViewportSpec[] =>
  labels.map((l) => parseViewport(l) as ViewportSpec)

/** Never settles: what a 30 s Playwright wait looks like from the outside. */
const hangs = (): Promise<never> => new Promise(() => undefined)

const fakeBrowser = (page: Record<string, unknown>) =>
  ({
    newContext: () =>
      Promise.resolve({
        newPage: () => Promise.resolve(page),
        addInitScript: () => Promise.resolve(),
        close: () => Promise.resolve(),
      }),
  }) as never

const fakePage = (
  declared: string[],
  locator: Record<string, unknown>,
  absent: Record<string, string[]> = {},
) => ({
  setDefaultTimeout: () => undefined,
  setViewportSize: () => Promise.resolve(),
  goto: () => Promise.resolve(),
  locator: () => locator,
  screenshot: () => Promise.resolve(),
  setContent: () => Promise.resolve(),
  mouse: { move: () => Promise.resolve() },
  keyboard: { press: () => Promise.resolve() },
  on: () => undefined,
  off: () => undefined,
  evaluate: (expression: unknown, _arg?: unknown): Promise<unknown> =>
    Promise.resolve(
      expression === pageSize
        ? { width: 0, height: 0 }
        : expression === readFactsInPage
          ? {
              anchors: ['strip'],
              states: { strip: declared },
              absent: { strip: absent['strip'] ?? [] },
              content: '',
              overflowX: 0,
            }
          : undefined,
    ),
})

const input = (page: Record<string, unknown>, states: ShotState[], log: string[] = []) => ({
  browser: fakeBrowser(page),
  base: 'http://x',
  routes: ['/'],
  viewports: specs(DESKTOP, PHONE),
  states,
  pngDir: '/unused',
  anchorWaitMs: 0,
  settleMs: 0,
  log: (line: string) => void log.push(line),
})

describe('a target that is not visible', () => {
  // Every Playwright wait hangs; only the page-side probe answers, and it says the anchor is hidden.
  const hidden = {
    first: () => hidden,
    count: () => Promise.resolve(1),
    boundingBox: hangs,
    hover: hangs,
    waitFor: hangs,
    screenshot: hangs,
    evaluate: () => Promise.resolve('display: none'),
  }

  test('hover, focus and tooltip record `absent` with the reason in under 5 s, never a 30 s error', async () => {
    const started = Date.now()
    const out = await capture(input(fakePage([], hidden), ['hover', 'focus', 'tooltip']))
    expect(Date.now() - started).toBeLessThan(5_000)
    const strip = out.shots.filter((s) => s.name === 'strip' && s.status !== 'skipped')
    expect(strip.length).toBeGreaterThan(0)
    expect(strip.every((s) => s.status === 'absent' && s.file === null)).toBe(true)
    expect(strip.every((s) => /display: none/.test(s.note ?? ''))).toBe(true)
  }, 8_000)

  test('a hidden `rest` anchor is a fast error naming the reason, never a pass', async () => {
    const started = Date.now()
    const out = await capture(input(fakePage([], hidden), ['rest']))
    expect(Date.now() - started).toBeLessThan(5_000)
    const strip = out.shots.filter((s) => s.name === 'strip')
    expect(strip).toHaveLength(4)
    expect(
      strip.every(
        (s) => s.status === 'error' && s.note === 'not visible at this viewport: display: none',
      ),
    ).toBe(true)
  }, 8_000)

  test('a hidden `rest` anchor that declares itself absent there is `absent`', async () => {
    const out = await capture(input(fakePage([], hidden, { strip: ['rest'] }), ['rest']))
    const strip = out.shots.filter((s) => s.name === 'strip')
    expect(strip.every((s) => s.status === 'absent')).toBe(true)
  })
})

describe('an anchor under an open overlay', () => {
  const covered = {
    first: () => covered,
    count: () => Promise.resolve(1),
    boundingBox: () => Promise.resolve({ x: 0, y: 0, width: 10, height: 10 }),
    hover: hangs,
    waitFor: hangs,
    screenshot: () => Promise.resolve(),
    evaluate: (fn: unknown) =>
      Promise.resolve(
        typeof fn === 'function' && fn.name === 'coveredInPage'
          ? 'covered by an open overlay (dialog-content)'
          : '',
      ),
  }

  test('hover, focus, keys and tooltip are absent with the reason, rest still shoots', async () => {
    const started = Date.now()
    const out = await capture(
      input(fakePage([], covered), ['rest', 'hover', 'focus', 'keys', 'tooltip']),
    )
    expect(Date.now() - started).toBeLessThan(5_000)
    const strip = out.shots.filter((s) => s.name === 'strip' && s.status !== 'skipped')
    const steps = strip.filter((s) => s.state !== 'rest')
    expect(steps.length).toBeGreaterThan(0)
    expect(steps.every((s) => s.status === 'absent' && s.file === null)).toBe(true)
    expect(steps.every((s) => /covered by an open overlay/.test(s.note ?? ''))).toBe(true)
    expect(strip.filter((s) => s.state === 'rest').every((s) => s.status === 'ok')).toBe(true)
    expect(out.shots.some((s) => s.status === 'error')).toBe(false)
  }, 8_000)

  test('a URL state (empty) the overlay covers is absent with the reason, rest still shoots', async () => {
    const out = await capture(input(fakePage(['empty'], covered), ['rest', 'empty']))
    const empty = out.shots.filter((s) => s.name === 'strip' && s.state === 'empty')
    expect(empty.length).toBeGreaterThan(0)
    expect(empty.every((s) => s.status === 'absent' && s.file === null)).toBe(true)
    expect(empty.every((s) => /covered by an open overlay/.test(s.note ?? ''))).toBe(true)
    const rest = out.shots.filter((s) => s.name === 'strip' && s.state === 'rest')
    expect(rest.every((s) => s.status === 'ok')).toBe(true)
  }, 8_000)
})

describe('framing an anchor', () => {
  const framed = (locator: Record<string, unknown>) => {
    const calls: string[] = []
    const page = fakePage([], locator)
    const evaluate = page.evaluate
    page.evaluate = (expression: unknown, arg?: unknown) => {
      if (typeof expression === 'function') calls.push(expression.name)
      return evaluate(expression, arg)
    }
    return { page, calls }
  }

  test('a measure that rejects puts the chrome back and surfaces as the shot error', async () => {
    const broken = {
      first: () => broken,
      count: () => Promise.resolve(1),
      evaluate: () => Promise.reject(new Error('boom')),
      screenshot: () => Promise.resolve(),
    }
    const { page, calls } = framed(broken)
    const out = await capture(input(page, ['rest']))
    const strip = out.shots.filter((s) => s.name === 'strip')
    expect(strip.every((s) => s.status === 'error' && s.note === 'boom')).toBe(true)
    // Every hide is followed by its show, and the _page shot still runs with the chrome back.
    expect(calls.filter((n) => n === 'hideChrome')).toHaveLength(4)
    expect(calls.filter((n) => n === 'showChrome')).toHaveLength(4)
    expect(out.shots.find((s) => s.name === '_page')?.status).toBe('ok')
  })

  test('a missing anchor says so at once instead of timing out measuring it', async () => {
    const missing = {
      first: () => missing,
      count: () => Promise.resolve(0),
      evaluate: hangs,
    }
    const started = Date.now()
    const out = await capture(input(framed(missing).page, ['rest']))
    expect(Date.now() - started).toBeLessThan(5_000)
    const strip = out.shots.filter((s) => s.name === 'strip')
    expect(strip.every((s) => s.status === 'error' && s.note === 'anchor not found')).toBe(true)
  }, 8_000)
})

describe('a route with no declared states', () => {
  const visible = {
    first: () => visible,
    count: () => Promise.resolve(1),
    boundingBox: () => Promise.resolve({ x: 0, y: 0, width: 10, height: 10 }),
    screenshot: () => Promise.resolve(),
    evaluate: () => Promise.resolve(''),
  }

  test('every URL state is not-declared on every anchor, with the note that says why', async () => {
    const out = await capture(input(fakePage([], visible), ['rest', 'empty', 'loading', 'error']))
    const skipped = out.shots.filter((s) => s.status === 'not-declared')
    expect(skipped.length).toBe(12)
    expect(skipped.every((s) => s.note === NO_STATES_NOTE && s.file === null)).toBe(true)
  })

  test('a route that declares one state reloads for it and skips the others by anchor', async () => {
    const out = await capture(input(fakePage(['empty'], visible), ['rest', 'empty', 'loading']))
    const of = (state: string) => out.shots.filter((s) => s.name === 'strip' && s.state === state)
    expect(of('empty').every((s) => s.status === 'ok')).toBe(true)
    expect(
      of('loading').every(
        (s) => s.status === 'not-declared' && s.note === 'anchor does not declare this state',
      ),
    ).toBe(true)
  })
})

// ── Real Chrome ────────────────────────────────────────────────────────────────────────────────

const TALL_PX = 2300
const REVEAL_FIXTURE = `<!doctype html><style>[hidden]{display:block}div{height:40px;background:#00f}</style>
<div data-shot=attr hidden></div><div data-shot=zero style="height:0"></div>
<div data-shot=vis style="visibility:hidden"></div><section style="display:none"><div data-shot=anc></div></section>
<div data-shot=gone-ok data-shot-absent="rest" hidden></div><div data-shot=seen></div>`

const FIXTURE = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<style>
  html,body{margin:0;height:100%}
  main{height:100dvh;overflow:auto;padding-bottom:100px;box-sizing:border-box;background:#fff}
  header{position:sticky;top:0;height:56px;background:#f00;z-index:5}
  nav{position:fixed;left:0;right:0;bottom:0;height:80px;background:#f00;z-index:5}
  main{scroll-behavior:smooth}
  [data-shot=card]{height:200px;background:#00f}
  .nb{height:200px;background:#f0f;margin:24px 0}
  [data-shot=tall]{height:${TALL_PX}px;background:#00f;margin:24px 0}
  [data-shot=near]{height:780px;background:#00f;margin:24px 0}
  #end{height:40px;background:#0f0}
</style>
<nav><div role=menu hidden></div></nav>
<main><header></header>
  <div data-shot=near><button>near</button></div>
  <div data-shot=tall><button>tall</button></div>
  <div class=nb></div><div data-shot=card><button>card</button></div><div class=nb></div>
  <div id=end></div>
</main>`

const HOVER_FIXTURE = `<!doctype html><style>
  body{margin:0}
  [data-shot=btn]{display:block;width:200px;height:60px;background:#fff}
  @media (hover:hover){[data-shot=btn]:hover{background:#00f}}
</style><div data-shot=btn></div>`

/** Slot anchors with no data-shot attribute: the outermost public slots are found by name. */
const SLOTS_FIXTURE = `<!doctype html><body style="margin:0">
<div data-slot="stat-card" data-phase="ready" style="height:80px;background:#eee">Revenue</div>
<div data-slot="chart-card" style="height:80px;background:#ddd"><div data-slot="card" style="height:40px">inner</div></div>
<div data-slot="other" style="height:80px">not an anchor</div>`

/** Two anchors declaring states; only `obeys` changes under `?shot-state=empty`. */
const IGNORED_FIXTURE = `<!doctype html><body style="margin:0">
<div data-shot=ignores data-phase=ready style="height:80px;background:#00f"></div>
<div data-shot=obeys data-phase=ready style="height:80px;background:#00f"></div>
<div data-shot=rests style="height:80px;background:#00f"><div data-phase=empty></div></div>
<div data-shot=half style="height:80px;background:#00f"><div data-phase=empty></div><div data-phase=ready></div></div>
<script>
  if (/shot-state=empty/.test(location.search)) document.querySelector('[data-shot=obeys]').style.background = '#f00'
</script>`

/** A catalogue: a wrapper with the phase replaces 600 cards, and a stat card whose own phase is nested in it. */
const CATALOGUE_FIXTURE = `<!doctype html><body style="margin:0"><script>
  const state = new URLSearchParams(location.search).get('shot-state')
  const cards = Array.from({ length: 600 }, (_, i) => '<div data-slot="card" style="height:40px">Book ' + i + '</div>').join('')
  const stat = '<div data-slot="stat-card" style="height:40px"><div data-phase="ready">600</div></div>'
  document.body.innerHTML = '<div data-slot="query-state" data-phase="' + (state ?? 'ready') + '">' +
    (state ? '<p>No books</p>' : stat + '<div data-slot="card-grid">' + cards + '</div>') + '</div>'
</script>`

/** A strip cell holding a nested anchor (at rest and empty), and an `empty-row` that renders only under `empty`. */
const STRIP_FIXTURE = `<!doctype html><body style="margin:0"><script>
  const empty = /shot-state=(empty|loading)/.test(location.search)
  document.body.innerHTML = '<div data-shot-states="empty loading"><div data-shot="strip-weight" style="height:80px">' +
    '<div data-shot="strip-footer-weight-goal" style="height:30px">Set a goal</div></div>' +
    (empty ? '<div data-shot="empty-row" style="height:40px">No session</div>' : '') + '</div>'
</script>`

const SKELETON_FIXTURE = `<!doctype html><style>
  body{margin:0}
  .card{height:200px;position:relative}
  .bar{position:relative;height:30px;margin-bottom:20px}
  .bar::after{content:'';position:absolute;inset:0;background:#ccc}
</style><div data-shot=loading class=card>${'<div class=bar></div>'.repeat(4)}</div>
<div data-shot=blank class=card></div>
<div data-shot=dot class=card style="position:relative"><style>[data-shot=dot]::after{content:'';position:absolute;top:0;left:0;width:8px;height:8px;background:#f00}</style></div>`

/** A chart host that announces, one that throws on the second press (a closure reading a later const), a row host, an anchor with no host and a one-tab-stop list (a linked `BarList`). */
const KEYS_FIXTURE = `<!doctype html><body style="margin:0">
<div data-shot=good class=card><div tabindex=0 class=ts-chart aria-roledescription=chart aria-label="Good chart" style="width:200px;height:100px;background:#00f"><i id=g-live aria-live=polite></i></div></div>
<div data-shot=boom class=card><div id=boom tabindex=0 class=ts-chart aria-label="Boom chart" style="width:200px;height:100px;background:#00f"></div></div>
<div data-shot=rows class=card><table><tbody><tr tabindex=0 id=r0><td>one</td></tr><tr tabindex=-1 id=r1><td>two</td></tr><tr tabindex=-1 id=r2><td>three</td></tr></tbody></table><i id=r-live aria-live=polite></i></div>
<div data-shot=plain class=card><button>Go</button></div>
<div data-shot=spark class=card><div data-slot=sparkline role=group tabindex=0 class=ts-chart aria-roledescription=chart aria-label="Queue per week" style="width:200px;height:56px;background:#00f"><i id=s-live aria-live=polite></i></div></div>
<div data-shot=list class=card><ul role=list tabindex=0 aria-label="Kinds"><li>chat</li><li>code</li></ul><i id=l-live aria-live=polite></i></div>
<script>
{
  const kinds = ['chat', 'code']
  let at = -1
  document.querySelector('[aria-label="Kinds"]').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown') return
    at = Math.min(kinds.length - 1, at + 1)
    document.getElementById('l-live').textContent = kinds[at]
  })
}
{
  const spark = document.querySelector('[aria-label="Queue per week"]')
  let at = 11
  spark.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft') return
    at--
    document.getElementById('s-live').textContent = 'W' + (41 + at)
  })
}
const chart = (el, live, fail) => {
  let i = 0
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight') return
    i++
    if (fail && i === 2) { setTimeout(() => { throw new Error('announce read a const before its declaration') }); return }
    live.textContent = 'item ' + i
  })
}
chart(document.querySelector('[aria-label="Good chart"]'), document.getElementById('g-live'), false)
chart(document.getElementById('boom'), document.getElementById('g-live'), true)
const rows = [...document.querySelectorAll('tr')]
rows.forEach((r, n) => r.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' || !rows[n + 1]) return
  rows[n + 1].focus()
  document.getElementById('r-live').textContent = 'row ' + (n + 2)
}))
</script>`

/** The page side of `?shot-state`: the shipped helper, as the browser runs it, behind a query result that is ready with one row. */
const SHOT_STATE_JS = ['../../core/shot-flag.ts', '../../data/shot-state.ts']
  .map((file) =>
    new Bun.Transpiler({ loader: 'ts' }).transformSync(
      readFileSync(join(import.meta.dir, file), 'utf8'),
    ),
  )
  .join('\n')
  // One classic script: the two modules share a scope, so their imports and exports go.
  .replaceAll(/^import [^;]*;$/gm, '')
  .replaceAll(/^export \{[^}]*\};$/gm, '')
  .replaceAll(/^export /gm, '')
const SHOT_STATE_FIXTURE = `<!doctype html><body style="margin:0"><script>${SHOT_STATE_JS}</script>
<div data-shot=page data-phase=ready style="height:80px"></div>
<script>
  const r = shotState({ isPending: false, isError: false, error: null, data: [1] })
  const phase = r.isPending ? 'loading' : r.isError ? 'error' : r.data.length === 0 ? 'empty' : 'ready'
  const fill = { ready: '#00f', loading: '#0f0', error: '#f00', empty: '#ff0' }
  document.body.dataset.phase = phase
  document.querySelector('[data-shot=page]').style.background = fill[phase]
</script>`

const pw = resolvePlaywright(process.cwd())
const out = mkdtempSync(join(tmpdir(), 'basalt-harness-'))

/** One Chrome for the file, started by the first test that shoots: each test opens its own contexts, so they run at once. */
let chrome: Promise<PwBrowser> | undefined
let closeChrome = async (): Promise<void> => undefined
const sharedChrome = (): Promise<PwBrowser> =>
  (chrome ??= new Promise((ready, failed) => {
    const done = withBrowser(pw!, (browser: PwBrowser) => {
      ready(browser)
      return new Promise<void>((release) => {
        closeChrome = async () => {
          release()
          await done
        }
      })
    })
    done.catch(failed)
  }))

afterAll(async () => {
  await closeChrome()
  rmSync(out, { recursive: true, force: true })
})

/** Per-row verdict of a PNG, decoded by the browser itself: `blue`, `green`, `red`, `white` or `other`. */
const rowsOf = async (page: PwPage, file: string): Promise<string[]> => {
  const uri = `data:image/png;base64,${readFileSync(file).toString('base64')}`
  return page.evaluate<string[]>(`(async () => {
    const img = new Image(); img.src = ${JSON.stringify(uri)}; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const rows = []
    for (let y = 0; y < img.height; y++) {
      const [r, gr, b] = g.getImageData(Math.floor(img.width / 2), y, 1, 1).data
      rows.push(r > 200 && gr < 60 && b < 60 ? 'red' : b > 200 && r < 60 && gr < 60 ? 'blue'
        : gr > 200 && r < 60 && b < 60 ? 'green' : r > 200 && b > 200 && gr < 60 ? 'magenta' : r > 240 && gr > 240 && b > 240 ? 'white' : 'other')
    }
    return rows
  })()`)
}

type Run = {
  shots: Awaited<ReturnType<typeof capture>>['shots']
  anchors: Awaited<ReturnType<typeof capture>>['anchors']
  rows: (file: string | null) => Promise<string[]>
}

/** One capture of the fixture in real Chrome; `null` when no Chrome can start here. */
async function shoot(
  states: ShotState[],
  check: (run: Run) => Promise<void>,
  route = '/',
  inBrowser?: (browser: PwBrowser, base: string) => Promise<void>,
): Promise<void> {
  if (!pw) {
    if (process.env['CI']) throw new Error('no Playwright to run the real-Chrome tests in CI')
    return
  }
  // node:http, not Bun.serve: the unit-test preload replaces the global Response with happy-dom's.
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'text/html')
    res.end(
      req.url?.startsWith('/catalogue')
        ? CATALOGUE_FIXTURE
        : req.url?.startsWith('/strip')
          ? STRIP_FIXTURE
          : req.url === '/keys'
            ? KEYS_FIXTURE
            : req.url === '/reveal'
              ? REVEAL_FIXTURE
              : req.url === '/hover'
                ? HOVER_FIXTURE
                : req.url === '/slots'
                  ? SLOTS_FIXTURE
                  : req.url?.startsWith('/ignored')
                    ? IGNORED_FIXTURE
                    : req.url?.startsWith('/shot-state')
                      ? SHOT_STATE_FIXTURE
                      : req.url === '/skeleton'
                        ? SKELETON_FIXTURE
                        : FIXTURE,
    )
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  const dir = mkdtempSync(join(out, 'run-'))
  try {
    const browser = await sharedChrome()
    if (inBrowser) return await inBrowser(browser, `http://127.0.0.1:${port}`)
    const done = await capture({
      browser,
      base: `http://127.0.0.1:${port}`,
      routes: [route],
      viewports: specs(DESKTOP, PHONE),
      states,
      pngDir: dir,
      // Every fixture draws in its inline script, before `load`: nothing to wait for or let settle. A fixture that
      // leaves `loading` later needs a wait: `anchorWaitMs` bounds that poll too.
      anchorWaitMs: 0,
      settleMs: 0,
      // An `error` shot logs its reason (which step ran out of time): a red run has to show it.
      log: (line) => console.log(line),
    })
    const context = await browser.newContext({
      viewport: { width: 800, height: 600 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
      colorScheme: 'light',
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await check({
      shots: done.shots,
      anchors: done.anchors,
      rows: (file) => rowsOf(page, join(dir, (file ?? '').replace(/^png\//, ''))),
    })
    await context.close()
  } catch (error) {
    // No Chrome to launch: the pixel tests cannot run here, but CI must have one.
    if (!(error instanceof ShotError) || process.env['CI']) throw error
  } finally {
    server.close()
  }
}

describe.concurrent('real Chrome', () => {
  test('a pseudo-painted placeholder bar counts as content, a bare card stays empty', async () => {
    await shoot(
      ['rest'],
      async ({ anchors }) => {
        const ratio = (name: string) => anchors.find((a) => a.name === name)?.emptyRatio
        expect(ratio('loading')).toBeLessThan(0.3)
        expect(ratio('blank')).toBe(1)
        expect(ratio('dot')).toBeGreaterThan(0.9)
      },
      '/skeleton',
    )
  }, 120_000)

  test('slot anchors are found with no data-shot attribute, named <slot>-<n>', async () => {
    await shoot(
      ['rest'],
      async ({ shots, anchors }) => {
        for (const name of ['stat-card-1', 'chart-card-1']) {
          const of = shots.filter((s) => s.name === name && s.state === 'rest')
          expect(of, name).toHaveLength(4)
          expect(of.every((s) => s.status === 'ok')).toBe(true)
          expect(anchors.filter((a) => a.name === name)).toHaveLength(4)
        }
        // A nested slot and a slot outside the public list are not anchors.
        expect(shots.some((s) => s.name === 'card-1' || s.name === 'other-1')).toBe(false)
      },
      '/slots',
    )
  }, 120_000)

  test('a page that routes its query through shotState obeys all three states, and only under the runner', async () => {
    await shoot(
      ['empty', 'loading', 'error'],
      async ({ shots }) => {
        const states = shots.filter((s) => s.state !== 'rest' && s.name === 'page')
        expect(states.length).toBeGreaterThan(0)
        expect(states.every((s) => s.status === 'ok' && s.ignored === undefined)).toBe(true)
      },
      '/shot-state',
    )
    await shoot(
      [],
      async () => undefined,
      '/',
      async (browser, base) => {
        const context = await browser.newContext({
          viewport: { width: 400, height: 300 },
          deviceScaleFactor: 1,
          isMobile: false,
          hasTouch: false,
          colorScheme: 'light',
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        await page.goto(`${base}/shot-state?shot-state=empty`, { waitUntil: 'load' })
        expect(await page.evaluate<string>('document.body.dataset.phase')).toBe('ready')
        await context.close()
      },
    )
  }, 120_000)

  test('a grid of 600 cards crops six, and a wrapper that replaces them is no shot error', async () => {
    await shoot(
      ['rest', 'empty'],
      async ({ shots }) => {
        const names = [...new Set(shots.map((s) => s.name))].filter((n) => n.startsWith('card-'))
        expect(names).toEqual(['card-1', 'card-2', 'card-3', 'card-4', 'card-5', 'card-6'])
        const empty = shots.filter((s) => s.state === 'empty')
        expect(empty.filter((s) => s.name.startsWith('card-')).map((s) => s.status)).toEqual(
          Array.from({ length: 24 }, () => 'absent'),
        )
        // The wrapper's own frame is the page; an anchor that owns its phase, nested or not, still fails.
        expect(empty.filter((s) => s.name === '_page' && s.status === 'ok')).toHaveLength(4)
        const errors = shots.filter((s) => s.status === 'error')
        expect(errors.map((s) => `${s.name} ${s.state} ${s.note}`)).toEqual(
          Array.from({ length: 4 }, () => 'stat-card-1 empty anchor absent in this state'),
        )
      },
      '/catalogue',
    )
  }, 240_000)

  test('a state crop equal to the ready crop is `ignored`, a state the page obeys is not', async () => {
    await shoot(
      ['rest', 'empty'],
      async ({ shots }) => {
        const empty = (name: string) => shots.filter((s) => s.name === name && s.state === 'empty')
        expect(empty('ignores')).toHaveLength(4)
        expect(empty('ignores').every((s) => s.status === 'ok' && s.ignored === true)).toBe(true)
        expect(empty('obeys')).toHaveLength(4)
        expect(empty('obeys').every((s) => s.status === 'ok' && s.ignored === undefined)).toBe(true)
        expect(shots.some((s) => s.state === 'rest' && s.ignored)).toBe(false)
        // Rest already draws `empty`: the same crop proves nothing, unless a frame beside it sits in `ready`.
        expect(empty('rests').every((s) => s.ignored === undefined)).toBe(true)
        expect(empty('rests')[0]?.note).toBe('the rest frame already draws this state')
        expect(empty('half').every((s) => s.ignored === true)).toBe(true)
      },
      '/ignored',
    )
  }, 120_000)

  test('readFactsInPage names anchors, reads the declared states and the document overflow', async () => {
    await shoot(
      [],
      async () => undefined,
      '/',
      async (browser) => {
        const context = await browser.newContext({
          viewport: { width: 400, height: 300 },
          deviceScaleFactor: 1,
          isMobile: false,
          hasTouch: false,
          colorScheme: 'light',
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        await page.setContent(
          `<body style="margin:0"><div data-shot="listed" data-shot-states="empty error"></div>
          <section data-phase="ready"><div data-shot="sitting"></div></section>
          <div data-slot="stat-card"><div data-slot="card"></div></div>
          <div data-shot="gone" data-shot-absent="empty"></div>
          <div data-shot="none"></div>
          <div style="width:520px;height:10px"></div>`,
          { waitUntil: 'load' },
        )
        const facts = await page.evaluate(readFactsInPage, ['stat-card', 'card'])
        expect(facts.anchors).toEqual(['listed', 'sitting', 'stat-card-1', 'gone', 'none'])
        expect(facts.states['listed']).toEqual(['empty', 'error'])
        expect(facts.states['sitting']).toEqual(['empty', 'loading', 'error'])
        expect(facts.states['none']).toEqual([])
        expect(facts.absent['gone']).toEqual(['empty'])
        expect(facts.overflowX).toBe(120)
        const named = await page.evaluate<number>(
          'document.querySelectorAll("[data-shot-anchor]").length',
        )
        expect(named).toBe(5)
        await context.close()
      },
    )
  }, 120_000)

  test('the outermost DataTable root is the data-table anchor', async () => {
    await shoot(
      [],
      async () => undefined,
      '/',
      async (browser) => {
        const context = await browser.newContext({
          viewport: { width: 400, height: 300 },
          deviceScaleFactor: 1,
          isMobile: false,
          hasTouch: false,
          colorScheme: 'light',
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        await page.setContent(
          `<body><div data-slot="table-root"><div data-slot="table-root"></div></div>
          <div data-slot="table-root"></div></body>`,
          { waitUntil: 'load' },
        )
        const facts = await page.evaluate(readFactsInPage, ['data-table', 'table-root'])
        expect(facts.anchors).toEqual(['data-table-1', 'data-table-2'])
        await context.close()
      },
    )
  }, 120_000)

  test('an open overlay is an anchor of its own, its cards stay anchors, and it covers what sits under it', async () => {
    await shoot(
      [],
      async () => undefined,
      '/',
      async (browser) => {
        const context = await browser.newContext({
          viewport: { width: 400, height: 300 },
          deviceScaleFactor: 1,
          isMobile: false,
          hasTouch: false,
          colorScheme: 'light',
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        await page.setContent(
          `<body style="margin:0"><div data-slot="card" style="height:60px">under</div>
          <div data-slot="card" style="position:fixed;inset:200px 0 0 0">clear</div>
          <div style="position:fixed;inset:0 0 100px 0;z-index:5">
            <div data-slot="dialog-content" style="height:100px">
              <div data-slot="card">inside</div>
              <div data-slot="drawer-content">nested overlay</div>
            </div>
          </div>`,
          { waitUntil: 'load' },
        )
        const facts = await page.evaluate(readFactsInPage, [
          'card',
          'dialog-content',
          'drawer-content',
        ])
        expect(facts.anchors).toEqual(['card-1', 'card-2', 'dialog-content-1', 'card-3'])
        const coverOf = (name: string): Promise<string> =>
          page.locator(`[data-shot-anchor="${name}"]`).first().evaluate(coveredInPage)
        expect(await coverOf('card-1')).toBe('covered by an open overlay (dialog-content)')
        expect(await Promise.all(['card-2', 'dialog-content-1', 'card-3'].map(coverOf))).toEqual([
          '',
          '',
          '',
        ])
        await context.close()
      },
    )
  }, 120_000)

  test('readScaleInPage reads custom-property tokens and the Tailwind --spacing ladder', async () => {
    await shoot(
      [],
      async () => undefined,
      '/',
      async (browser) => {
        const context = await browser.newContext({
          viewport: { width: 400, height: 300 },
          deviceScaleFactor: 1,
          isMobile: false,
          hasTouch: false,
          colorScheme: 'light',
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        const read = async (css: string) => {
          await page.setContent(`<style>${css}</style><body></body>`, { waitUntil: 'load' })
          return page.evaluate(readScaleInPage, undefined)
        }
        const tokens = await read(
          ':root{--basalt-space-3:12px;--radius-md:8px;--text-sm:14px}.card{--basalt-space-agent-gap:6px;--basalt-text-micro:var(--basalt-space-3)}.x{color:red}',
        )
        expect(tokens.spacing).toEqual({ 'basalt-space-3': 12, 'basalt-space-agent-gap': 6 })
        expect(tokens.radius).toEqual({ 'radius-md': 8 })
        expect(tokens.fontSizes).toEqual({ 'text-sm': 14, 'basalt-text-micro': 12 })
        // 0.25rem is 4 px at the 16 px root: step N is N × 4.
        const { spacing } = await read(':root{--spacing:0.25rem}')
        expect([spacing['0.5'], spacing['1'], spacing['2'], spacing['24']]).toEqual([2, 4, 8, 96])
        expect(Object.keys(spacing)).toHaveLength(28)
        await context.close()
      },
    )
  }, 120_000)

  test('desktop reports a hovering fine pointer, mobile a coarse touch one', async () => {
    await shoot(
      [],
      async () => undefined,
      '/',
      async (browser) => {
        const probe = async (mobile: boolean) => {
          const context = await browser.newContext({
            viewport: { width: mobile ? 390 : 800, height: 600 },
            deviceScaleFactor: 1,
            isMobile: mobile,
            hasTouch: mobile,
            colorScheme: 'light',
            reducedMotion: 'reduce',
          })
          const page = await context.newPage()
          const media = await page.evaluate<string[]>(
            `['(hover: hover)', '(pointer: fine)', '(pointer: coarse)'].map((q) => String(matchMedia(q).matches))`,
          )
          await context.close()
          return media
        }
        expect(await probe(false)).toEqual(['true', 'true', 'false'])
        expect(await probe(true)).toEqual(['false', 'false', 'true'])
      },
    )
  }, 120_000)

  test('a (hover: hover) rule shows in the desktop hover crop, not at rest', async () => {
    await shoot(
      ['rest', 'hover'],
      async ({ shots, rows }) => {
        const crop = async (state: string) => {
          const s = shots.find(
            (x) => x.name === 'btn' && x.state === state && x.viewport === DESKTOP,
          )
          expect(s?.status).toBe('ok')
          return rows(s?.file ?? null)
        }
        expect((await crop('rest')).includes('blue')).toBe(false)
        expect((await crop('hover')).includes('blue')).toBe(true)
      },
      '/hover',
    )
  }, 120_000)

  test('a 2.5-viewport-tall anchor is captured whole, with no blank or chrome rows', async () => {
    await shoot(['rest', 'focus'], async ({ shots, rows }) => {
      for (const state of ['rest', 'focus'] as const) {
        for (const record of shots.filter((s) => s.name === 'tall' && s.state === state)) {
          expect(record.status).toBe('ok')
          const px = await rows(record.file)
          expect(px.length).toBeGreaterThanOrEqual(TALL_PX)
          // A focus crop adds a margin; the anchor body itself is blue top to bottom.
          expect(px.filter((r) => r === 'blue').length).toBeGreaterThanOrEqual(TALL_PX - 4)
          expect(px.filter((r) => r === 'white' || r === 'red').length).toBeLessThanOrEqual(
            state === 'focus' ? 16 : 0,
          )
        }
      }
    })
  }, 120_000)

  test('fixed and sticky chrome is absent from anchor crops', async () => {
    await shoot(['rest', 'hover', 'focus'], async ({ shots, rows }) => {
      const crops = shots.filter((s) => s.name === 'near' && s.status === 'ok')
      expect(crops.length).toBeGreaterThan(0)
      for (const crop of crops)
        expect((await rows(crop.file)).filter((r) => r === 'red')).toEqual([])
    })
  }, 120_000)

  test('the mobile page shot reaches the end of the page, with the chrome kept', async () => {
    await shoot(['rest'], async ({ shots, rows }) => {
      const page = shots.find(
        (s) => s.name === '_page' && s.viewport === PHONE && s.scheme === 'light',
      )
      expect(page?.status).toBe('ok')
      const px = await rows(page?.file ?? null)
      expect(px.length).toBeGreaterThan(844 + 400)
      expect(px.includes('green')).toBe(true)
      expect(px.includes('red')).toBe(true)
    })
  }, 120_000)

  test('a focus crop (390 included) is the focused anchor, never shifted onto a neighbour', async () => {
    await shoot(['focus'], async ({ shots, rows }) => {
      const crops = shots.filter((s) => s.name === 'card' && s.state === 'focus')
      expect(crops.map((s) => s.status)).toEqual(['ok', 'ok', 'ok', 'ok'])
      expect(crops.some((s) => s.viewport === PHONE)).toBe(true)
      for (const crop of crops) {
        const px = await rows(crop.file)
        expect(px.filter((r) => r === 'blue').length).toBeGreaterThanOrEqual(200 - 4)
        expect(px.filter((r) => r === 'magenta')).toEqual([])
      }
    })
  }, 120_000)

  test('a hidden anchor says why: hidden attribute, zero size, visibility, an ancestor', async () => {
    await shoot(
      ['rest', 'hover'],
      async ({ shots }) => {
        const note = (name: string, state: string) =>
          shots.find((s) => s.name === name && s.state === state && s.viewport === DESKTOP)
        const rest = (name: string) => note(name, 'rest')
        expect(rest('attr')).toMatchObject({ status: 'error' })
        expect(rest('attr')?.note).toBe('not visible at this viewport: hidden attribute')
        expect(rest('zero')?.note).toBe('not visible at this viewport: zero size')
        expect(rest('vis')?.note).toBe('not visible at this viewport: visibility: hidden')
        expect(rest('anc')?.note).toBe('not visible at this viewport: display: none on an ancestor')
        expect(rest('gone-ok')?.status).toBe('absent')
        expect(rest('seen')?.status).toBe('ok')
        expect(note('attr', 'hover')?.status).toBe('absent')
      },
      '/reveal',
    )
  }, 120_000)

  test('an anchor nested in a strip cell is captured at rest and under empty (regression lock)', async () => {
    await shoot(
      ['rest', 'empty'],
      async ({ shots }) => {
        const goal = shots.filter((s) => s.name === 'strip-footer-weight-goal')
        for (const state of ['rest', 'empty']) {
          const of = goal.filter((s) => s.state === state)
          expect(of).toHaveLength(4)
          expect(of.every((s) => s.status === 'ok')).toBe(true)
        }
      },
      '/strip',
    )
  }, 120_000)

  test('an anchor that renders only under URL states is `absent` at rest, once, whatever the states', async () => {
    await shoot(
      ['rest', 'empty', 'loading'],
      async ({ shots }) => {
        const row = (state: string) =>
          shots.filter((s) => s.name === 'empty-row' && s.state === state)
        expect(row('rest')).toHaveLength(4)
        expect(
          row('rest').every((s) => s.status === 'absent' && s.note === 'not rendered at rest'),
        ).toBe(true)
        for (const state of ['empty', 'loading'])
          expect(row(state).every((s) => s.status === 'ok')).toBe(true)
      },
      '/strip',
    )
  }, 120_000)
})

describe.concurrent('keys state', () => {
  test('presses the key the host takes twice, logs live text and focus, and names a page error', async () => {
    await shoot(
      ['keys'],
      async ({ shots }) => {
        const of = (name: string) => shots.filter((s) => s.name === name && s.state === 'keys')
        const good = of('good')
        expect(good).toHaveLength(4)
        expect(good.map((s) => s.note)).toEqual([])
        expect(good[0]?.keys).toEqual({
          host: 'div[chart] "Good chart"',
          key: 'ArrowRight',
          presses: [
            { live: 'item 1', focused: 'div[chart] "Good chart"' },
            { live: 'item 2', focused: 'div[chart] "Good chart"' },
          ],
        })
        const rows = of('rows')
        expect(rows.every((s) => s.status === 'ok' && s.keys?.key === 'ArrowDown')).toBe(true)
        expect(rows[0]?.keys?.presses.map((p) => p.live)).toEqual(['row 2', 'row 3'])
        // A sparkline rests on its latest point: the keys state steps it back.
        const spark = of('spark')
        expect(spark.every((s) => s.status === 'ok' && s.keys?.key === 'ArrowLeft')).toBe(true)
        // The live text joins every region on the page; the rows anchor's stays from its own presses.
        expect(spark[0]?.keys?.presses.map((p) => p.live.split(' | ').at(-1))).toEqual([
          'W51',
          'W50',
        ])
        // A one-tab-stop list (a linked BarList) is a row host: it steps down and its region names the row.
        const list = of('list')
        expect(list.every((s) => s.status === 'ok' && s.keys?.key === 'ArrowDown')).toBe(true)
        expect(list[0]?.keys?.host).toBe('ul[list] "Kinds"')
        expect(list[0]?.keys?.presses.map((p) => p.live.split(' | ').at(-1))).toEqual([
          'chat',
          'code',
        ])
        // The throwing chart is a named defect with no frame; the log keeps what was read before it.
        const boom = of('boom')
        expect(boom).toHaveLength(4)
        for (const s of boom) {
          expect(s.status).toBe('error')
          expect(s.file).toBeNull()
          expect(s.note).toMatch(
            /^page error after ArrowRight press 2: announce read a const before its declaration$/,
          )
          expect(s.keys?.presses).toHaveLength(2)
        }
        expect(of('plain').every((s) => s.status === 'not-declared')).toBe(true)
      },
      '/keys',
    )
  }, 120_000)
})

/** The measurer's layout readings, on real boxes: each rule with a hit and a clean case. */
describe.concurrent('measured layout', () => {
  const measure = async (body: string) => {
    if (!pw) {
      if (process.env['CI']) throw new Error('no Playwright to run the real-Chrome tests in CI')
      return null
    }
    const context = await openContext(await sharedChrome(), 'light', specs('800x900')[0]!)
    try {
      const page = await context.newPage()
      await page.setContent(
        `<style>body{margin:0;font:14px/20px sans-serif}.grid{display:grid;grid-template-columns:repeat(3,200px);gap:12px}.tile{border:1px solid #999;height:200px}.cut{width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}</style><section id="root">${body}</section>`,
        { waitUntil: 'load' },
      )
      return await page.locator('#root').evaluate(measureAnchor)
    } finally {
      await context.close()
    }
  }
  const long = 'a sentence far wider than sixty pixels'

  test('cut text: the innermost clipping box is named, meant and drawn cuts are not', async () => {
    const hit = await measure(
      `<style>.unit::after{content:' per month'}</style><div style="width:50px;overflow:hidden;white-space:nowrap"><span class="unit">30,349</span></div><div class="cut unit">30,349</div><div style="width:80px;overflow:hidden"><div class="cut">${long}</div></div><div style="width:40px;overflow:clip;white-space:nowrap">${long}</div>`,
    )
    const clean = await measure(
      `<code class="cut" style="display:block">${long}</code><div class="cut" data-shot-cut="prompt bar">${long}</div><div class="cut" inert>${long}</div><div class="cut" aria-hidden="true">${long}</div>` +
        `<div style="width:200px;overflow:hidden"><p style="width:260px">Hi</p></div><div style="width:60px;overflow:hidden;white-space:nowrap">ok<span style="margin-left:200px">${long}</span></div>` +
        `<div class="cut" data-basalt-figure>${long}</div>` +
        `<div style="width:60px;overflow:auto;white-space:nowrap">${long}</div><div style="width:60px;overflow:hidden;position:relative;height:40px">ok<i style="position:absolute;left:0;width:300px;height:8px"></i></div>`,
    )
    if (!hit || !clean) return
    expect(hit.cutText).toHaveLength(4)
    expect(clean.cutText).toEqual([])
  }, 120_000)

  test('cut text: a hit area past an ellipsis cell is no cut, a cut word beside it still is', async () => {
    const style =
      '<style>.cell{width:200px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:flex;justify-content:space-between}' +
      ".tap{position:relative;width:28px;height:20px;flex:none;padding:0;border:0}.tap::after{content:'';position:absolute;inset:-8px}" +
      '.name{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}</style>'
    const clean = await measure(
      `${style}<div class="cell"><span class="name">invoice</span><button class="tap" aria-label="open"></button></div>`,
    )
    const hit = await measure(
      `${style}<div class="cell"><span class="name">${long}</span><button class="tap" aria-label="open"></button></div>` +
        `<div class="cell" style="display:block;width:40px;padding-right:20px;position:relative">invoices<button class="tap" aria-label="open" style="position:absolute;right:-4px;top:0"></button></div>` +
        `<div class="cell"><span style="flex:none;width:200px">name</span><span style="flex:none">hidden</span><button class="tap" aria-label="open"></button></div>`,
    )
    if (!clean || !hit) return
    expect(clean.cutText).toEqual([])
    expect(hit.cutText).toHaveLength(3)
  }, 120_000)

  test('data-shot-short: its box is no empty region, and every other check still reads it', async () => {
    const pane = (mark: string) =>
      `<div style="height:800px" ${mark}><p style="margin:0">One short mail</p><div class="cut">${long}</div></div>`
    const plain = await measure(pane(''))
    const blank = await measure(pane('data-shot-short=" "'))
    const marked = await measure(pane('data-shot-short="one mail"'))
    // A void beside the pane is not the pane's: it still counts.
    const beside = await measure(
      '<div data-shot-short="one mail" style="height:100px">a</div><div style="height:700px"></div>',
    )
    if (!plain || !blank || !marked || !beside) return
    expect(plain.emptyRatio).toBeGreaterThanOrEqual(0.4)
    expect(blank.emptyRatio).toBe(plain.emptyRatio)
    expect(marked.emptyRatio).toBe(0)
    expect(beside.emptyRatio).toBeGreaterThanOrEqual(0.4)
    expect(marked.cutText).toHaveLength(1)
    expect(marked.fontSizes).toEqual(plain.fontSizes)
  }, 120_000)

  test('empty tile: a void is named; a painted box with children fills its tile', async () => {
    const backs =
      '<div style="margin-top:60px;height:120px;border:1px solid #999"><span></span></div>'
    const hit = await measure(
      `<div class="grid"><div class="tile">Title</div>${`<div class="tile">${backs}</div>`.repeat(3)}</div>`,
    )
    const clean = await measure(
      `<div class="grid">${`<div class="tile">${backs}</div>`.repeat(4)}</div>`,
    )
    if (!hit || !clean) return
    expect(hit.emptyTiles).toHaveLength(1)
    expect(clean.emptyTiles).toEqual([])
  }, 120_000)

  test('lone tile: a last row under 60% is named; a full or spanned row is not', async () => {
    const tiles = (n: number) => '<div class="tile">x</div>'.repeat(n)
    const hit = await measure(`<div class="grid">${tiles(4)}</div>`)
    const clean = await measure(
      `<div class="grid">${tiles(6)}</div><div class="grid">${tiles(3)}<div class="tile" style="grid-column:1/-1">x</div></div>` +
        `<div class="grid"><div class="tile" style="grid-row:span 2;height:auto">x</div>${tiles(1)}<div class="tile" style="grid-column:span 1">x</div>${tiles(1)}</div>`,
    )
    if (!hit || !clean) return
    expect(hit.loneTiles).toHaveLength(1)
    expect(clean.loneTiles).toEqual([])
  }, 120_000)

  test('picture over text: an svg covers where it paints, not by its empty box or its own text', async () => {
    const layer = (shape: string) =>
      `<div style="position:relative;width:300px;height:80px"><svg width="300" height="80"><text x="0" y="28">label</text></svg><svg width="300" height="80" style="position:absolute;inset:0">${shape}</svg></div>`
    const hit = await measure(layer('<rect width="300" height="80" fill="#333"/>'))
    const clean = await measure(layer('<path d="M0 70H300" stroke="#333"/>'))
    if (!hit || !clean) return
    expect(hit.coveredText).toHaveLength(1)
    expect(clean.coveredText).toEqual([])
  }, 120_000)
})
