/**
 * The quality matrix (quality-contract section 4): every playground route and the expression app's index x viewport x scheme, each
 * cell running the same assertions consumers import as `quality.*`, plus one 390 dark pseudo-locale
 * cell per route, and the hover guard over every page.
 *
 *   BASALT_MATRIX=sampled  the core cells (core.ts), and the cells of the routes named (a tour stop's de and zh-Hans
 *                          cells with them, no other language cell)                      (a pull request, master, make check)
 *   BASALT_MATRIX=whole    routes x {1800x1200 light en, 390x844 dark pseudo} + hover     (the nightly run)
 *                          + the playground's routes x 390 in each shipped language (layout checks)
 *   BASALT_MATRIX=full     routes x {1800x1200, 390x844} x {light, dark} + pseudo         (make evidence)
 *
 * Unset (the root `bun test`), the file does nothing: it needs Chrome and no happy-dom preload.
 *
 *   BASALT_MATRIX_CONCURRENCY=<n>  n cells at once in this process, with `bun test --max-concurrency=<n>` (`make
 *   quality-matrix` passes both). Unset: one at a time, the memory the mini's budget counts. CI runs three: a cell mostly
 *   waits for its page (docs/v3/verdicts/ci-cost.md).
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { runCell, runLanguageCell } from './assertions'
import { CORE, MATRIX_LANGUAGES, keepsCell } from './core'
import { TOUR_STOPS, englishOnPage, readsEnglish } from './english'
import type { CellView, MatrixLanguage, MatrixRun } from './core'
import type { BasaltMessages } from '../../../src/core/messages'
import { de } from '../../../src/messages/de'
import { es } from '../../../src/messages/es'
import { fr } from '../../../src/messages/fr'
import { zhHans } from '../../../src/messages/zh-hans'
import { classify, KNOWN, KNOWN_CHIPS, waiverLine } from './known'
import type { KnownFinding } from './known'
import { bootMatrix } from './harness'
import { hoverFindings, KNOWN_SHIFTS, REBUILT_PAGES, TRIAL_PAGES } from './hover-shift'
import { KNOWN_STEADY, steadyFindings } from './steady'
import { EXPRESSION_INDEX, appOf, parseRoutes, routePaths, scenarioPaths } from './routes'
import { inShard, parseShard, shardLine } from './shard'
import { retryOnStall, stalled } from './stall'

const mode = process.env['BASALT_MATRIX']
const enabled = mode === 'sampled' || mode === 'whole' || mode === 'full'
const run: MatrixRun = enabled ? (mode as MatrixRun) : 'sampled'
const harness = enabled ? await bootMatrix() : null
// `BASALT_MATRIX_SHARD=<i>/<n>` runs a share of the cells (CI: one job per share); shard.ts has the rule.
const shard = parseShard(process.env['BASALT_MATRIX_SHARD'])
// `BASALT_MATRIX_ROUTES=<list>` names routes whose cells run, `BASALT_MATRIX_CORE=1` adds the core to them
// (routes.ts, core.ts); the shard divides what is left.
const only = parseRoutes(process.env['BASALT_MATRIX_ROUTES'])
const filter = { run, routes: only, core: process.env['BASALT_MATRIX_CORE'] === '1' }
let ran = 0
let total = 0
// Each cell has its own browser context, so cells share the browser and the builds and nothing else.
const cellTest =
  Number(process.env['BASALT_MATRIX_CONCURRENCY'] ?? '1') > 1 ? test.concurrent : test

type Cell = {
  route: string
  width: number
  height: number
  scheme: 'light' | 'dark'
  pseudo: boolean
}

const DESKTOP = { width: 1800, height: 1200 }
const PHONE = { width: 390, height: 844 }

function cells(): Cell[] {
  const out: Cell[] = []
  const add = (view: CellView, cell: Cell): void => {
    if (keepsCell(filter, 'quality', cell.route, view)) out.push(cell)
  }
  // The playground's routes, and the expression app's index (its scenarios are hover-guard pages only). A layout file
  // and its index share a path: one route, one set of cells.
  for (const route of new Set([...routePaths(), EXPRESSION_INDEX])) {
    if (mode === 'full') {
      for (const [view, size] of [
        ['desktop', DESKTOP],
        ['phone', PHONE],
      ] as const) {
        for (const scheme of ['light', 'dark'] as const) {
          add(view, { route, ...size, scheme, pseudo: false })
        }
      }
      add('phone', { route, ...PHONE, scheme: 'dark', pseudo: true })
    } else {
      add('desktop', { route, ...DESKTOP, scheme: 'light', pseudo: false })
      add('phone', { route, ...PHONE, scheme: 'dark', pseudo: true })
    }
  }
  return out
}

const used = new Set<KnownFinding>()
/** The cycle-waived routes (`KNOWN_CHIPS`) whose sweep still drew a chip over a tick. */
const usedChips = new Set<string>()
/** The `KNOWN_STEADY` entries whose page is still unsteady. */
const usedSteady = new Set<string>()

afterAll(async () => {
  await harness?.close()
  // `scripts/check-matrix-shards.ts` sums these lines over the shard logs: the shards ran every cell.
  if (harness !== null) process.stdout.write(`${shardLine(shard, ran, total)}\n`)
  // The same script fails a whole run for a waiver that no shard matched.
  if (harness !== null && mode === 'whole' && only === null)
    process.stdout.write(`${waiverLine(used, usedChips)}\n`)
  if (harness !== null && only !== null)
    process.stdout.write(`matrix-routes ${[...only].join(',')}\n`)
  // A green run of named routes must not read as a pass of all their language cells.
  if (harness !== null && only !== null && mode === 'sampled')
    process.stdout.write(
      "matrix-routes ran no language cell beyond the core's and a tour stop's de and zh-Hans: QUALITY_MATRIX=whole runs them\n",
    )
}, 30_000)

describe.skipIf(harness === null)(`quality matrix (${mode})`, () => {
  const all = enabled ? cells() : []
  total += all.length
  cellTest.each(inShard(all, shard))(
    '$route $width x $height $scheme pseudo=$pseudo',
    async (cell) => {
      if (harness === null) return
      ran += 1
      const pointer = cell.width <= 600 ? 'coarse' : 'fine'
      const name = `${cell.route} ${cell.width} x ${cell.height} ${cell.scheme} pseudo=${cell.pseudo}`
      const failures = await retryOnStall(name, async () => {
        const page = await harness.open({ width: cell.width, height: cell.height, pointer })
        try {
          const { quality } = await import('../../../src/testing/quality')
          await quality.setScheme(page, cell.scheme)
          const origin = cell.pseudo ? harness.pseudoOrigin : harness.origin
          await page.goto(origin(appOf(cell.route)) + cell.route)
          await page.waitForSelector('[data-slot], main', { timeout: 15_000 })
          return await runCell(page, { pointer, pseudo: cell.pseudo })
        } finally {
          await page.context().close()
        }
      })
      const { unexpected, matched } = classify(cell.route, failures)
      for (const entry of matched) used.add(entry)
      expect(unexpected.join('\n')).toBe('')
    },
    180_000,
  )
})

// The language cells: each playground route at 390 wide in each shipped language, chosen through the
// playground's own language switch (its stored value). They run the layout checks alone.
const PACKS: Readonly<Record<MatrixLanguage, BasaltMessages>> = { de, es, fr, 'zh-Hans': zhHans }

/** The locale the playground's switch stores per language. */
const LOCALES: Readonly<Record<MatrixLanguage, string>> = {
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  'zh-Hans': 'zh-Hans',
}

/**
 * The pack's fixed words: what `labelCut` reads as built in. It matches by text, so the line before
 * what is new in a conversation is left out: "New" is also an app's own status, which a phone table
 * may ellipsize.
 */
const builtinsOf = (language: MatrixLanguage): string[] =>
  Object.entries(PACKS[language]).flatMap(([key, text]) =>
    key !== 'ai.conversationNewLine' && typeof text === 'string' && text.trim().length > 1
      ? [text]
      : [],
  )

describe.skipIf(harness === null)('language cells: no cut or overlapping built-in label', () => {
  const all = enabled
    ? [...new Set(routePaths())].flatMap((route) =>
        MATRIX_LANGUAGES.filter((language) => keepsCell(filter, language, route, 'phone')).map(
          (language) => ({ route, language }),
        ),
      )
    : []
  total += all.length
  cellTest.each(inShard(all, shard))(
    '$route $language 390',
    async ({ route, language }) => {
      if (harness === null) return
      ran += 1
      const failures = await retryOnStall(`${route} ${language} 390`, async () => {
        const page = await harness.open({ ...PHONE, pointer: 'coarse' })
        try {
          const stored = JSON.stringify(JSON.stringify({ v: 1, value: LOCALES[language] }))
          await page.addInitScript(`localStorage.setItem('basalt:playground:locale', ${stored})`)
          const stop = TOUR_STOPS[route]
          await page.goto(harness.origin('playground') + (stop ?? route))
          // The provider writes `<html lang>` once the pack has loaded: without it the cell reads English.
          await page.waitForSelector(`html[lang="${LOCALES[language]}"]`, { timeout: 15_000 })
          await page.waitForSelector('[data-slot], main', { timeout: 15_000 })
          const core = CORE.some((cell) => cell.kind === language && cell.route === route)
          const found = await runLanguageCell(page, builtinsOf(language), core)
          if (!stalled(found) && stop !== undefined && readsEnglish(language)) {
            // A tour stop also reads no English, with the rail and every column drawn.
            const english = new Set(await englishOnPage(page, language))
            await page.setViewportSize(DESKTOP)
            for (const text of await englishOnPage(page, language)) english.add(text)
            if (english.size > 0) found.push(`english: ${[...english].slice(0, 12).join(' | ')}`)
          }
          return found
        } finally {
          await page.context().close()
        }
      })
      const { unexpected, matched } = classify(route, failures)
      for (const entry of matched) used.add(entry)
      expect(unexpected.join('\n')).toBe('')
    },
    90_000,
  )
})

// The hover guard: every route and every scenario (a sampled run: the core's pages) at the owner's two review widths, a fine pointer
// swept across each chart plot. A plot that moves under the pointer, a tooltip that changes side more
// than once, or a card whose text or widths change outside its readout line fails its page.
describe.skipIf(harness === null)('hover changes the readout, never the chart or its card', () => {
  const pages = [...new Set([...routePaths(), EXPRESSION_INDEX, ...scenarioPaths()])]
  const sizes = [
    ['desktop', DESKTOP],
    ['phone', PHONE],
  ] as const
  const all = enabled
    ? pages.flatMap((route) =>
        sizes
          .filter(([view]) => keepsCell(filter, 'hover', route, view))
          .map(([, size]) => ({ route, ...size })),
      )
    : []
  total += all.length
  cellTest.each(inShard(all, shard))(
    '$route $width x $height',
    async (cell) => {
      if (harness === null) return
      ran += 1
      const page = await harness.open({ width: cell.width, height: cell.height, pointer: 'fine' })
      try {
        await page.goto(harness.origin(appOf(cell.route)) + cell.route)
        await page.waitForSelector('[data-slot], main', { timeout: 15_000 })
        const found = await hoverFindings(page)
        const of = (kind: string): string =>
          found
            .filter((f) => f.kind === kind)
            .map((f) => f.text)
            .join('\n')
        expect(of('tooltip')).toBe('')
        // A chip over a tick label, or the same x chip on charts stacked on one cursor, is the kit's on every page;
        // a cycle folder waives its builds' chips (`knownChips` in its known.ts) until the kit row fixes them.
        if (!KNOWN_CHIPS.includes(cell.route)) expect(of('chip')).toBe('')
        else if (of('chip') !== '') usedChips.add(cell.route)
        // A trial build's card follows the focus until its rerun (`TRIAL_PAGES`): only its card check is skipped.
        const trial = TRIAL_PAGES.some((prefix) => cell.route.startsWith(prefix))
        const rebuilt = REBUILT_PAGES.some((prefix) => cell.route.startsWith(prefix))
        if (!trial || rebuilt) expect(of('card')).toBe('')
        const moved = of('moved')
        const known = KNOWN_SHIFTS[`${cell.route} ${cell.width}`]
        if (known === undefined) expect(moved).toBe('')
        // A known shift that no longer moves is fixed: its entry goes.
        else
          expect(
            moved,
            `fixed? remove KNOWN_SHIFTS "${cell.route} ${cell.width}": ${known}`,
          ).not.toBe('')
        const key = `${cell.route} ${cell.width}`
        const steady = (await steadyFindings(page)).map((f) => `${f.kind}: ${f.text}`).join('\n')
        const knownSteady = KNOWN_STEADY[key]
        if (knownSteady === undefined) expect(steady).toBe('')
        // A known finding that is gone is fixed: its entry goes.
        else {
          expect(steady, `fixed? remove KNOWN_STEADY "${key}": ${knownSteady}`).not.toBe('')
          usedSteady.add(key)
        }
      } finally {
        await page.context().close()
      }
    },
    180_000,
  )
})

// The stale check of an unsharded full run. A shard sees a part of the cells, so a whole run's check reads
// every shard's waiver line instead (scripts/check-matrix-shards.ts).
describe.skipIf(harness === null || mode !== 'full' || shard !== null)('known findings', () => {
  test('every entry still matches a failing item', () => {
    const stale = KNOWN.filter((entry) => !used.has(entry)).map(
      (e) => `${e.route} ${e.assertion} ${String(e.item)}`,
    )
    expect(stale).toEqual([])
  })

  test('every chip waiver still matches a chip over a tick', () => {
    expect(KNOWN_CHIPS.filter((route) => !usedChips.has(route))).toEqual([])
  })

  test('every steady entry still matches an unsteady page', () => {
    expect(Object.keys(KNOWN_STEADY).filter((key) => !usedSteady.has(key))).toEqual([])
  })
})
