/**
 * Byte test of the hand-SVG `Sparkline` and `MiniBars` (S2 verdict HAND-SVG, `docs/v3/spikes/charts-s2.md`).
 * Each probe is a production Vite build with every peer bundled (React included) minus the same
 * `base0` the S2 probes subtracted, the contract's method (quality-contract
 * section 6). Two gates: the S2 ceiling (the engine probe's gz plus 5 percent, rounded up to 0.5 KB,
 * which the engine-free parts must sit far under) and the parts' own ceiling (this measurement plus
 * 5 percent, rounded up to 0.5 KB), which is the number a later change has to move on purpose.
 */
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { describe, expect, test } from 'bun:test'
import { build } from 'vite'
import { NEWEST_PEERS } from '../../../scripts/check-budgets/peer-set'

const KB = 1024
const PROBE_DIR = join(import.meta.dir, 'sparkline-probe')
const BASE0 = join(PROBE_DIR, 'base0.tsx')

/** The one formula of v3-freeze-g1: measured gz plus 5 percent, rounded up to 0.5 KB. */
export const ceilingOf = (measured: number): number =>
  Math.ceil((measured * 1.05) / (KB / 2)) * (KB / 2)
export const ceilingKb = (measured: number): number => ceilingOf(measured) / KB

/** charts-1a S2, gz over base0: the sparkline probe (40,699 B) and the bar probe (42,344 B) on the engine. */
const S2 = { sparkline: 40_699, bar: 42_344 } as const

/**
 * Measured 2026-11-17, Vite 8 / Rolldown, React 19.3.0, minus base0 (gz bytes): +591 B on 2026-11-11
 * for the chart host's live region, named points, the cap and its caret, and the dim on a step.
 * 2026-11-29 (Issue 3614): the sparkline's comparison line, threshold and breach dots (+1.2 KB), the
 * mini bars' tones and tick and capsule forms (+1.3 KB), and the shared focus seam both take.
 * 2026-11-30 (Issue 3614): the seam is the focus store (Issue 3632), which both read from (+~0.4 KB).
 * 2026-12-01 (Issue 3945): the marks' words come from the `mark` message area (+~0.45 KB).
 * 2026-12-02 (Issue 4313): the frame reads a held run (`useMarkSpan`) and the sparkline draws it as a band (+~0.3 KB).
 * 2026-12-05 (Issue 5087): the mini bars time an item's arrival (`enterDelay`, `core/enter`) (+~0.4 KB).
 * 2026-12-07 (Issue 5357): the mini bars stack a second series and take a caller's `max` (+~0.45 KB).
 * 2026-12-07 (Issue 5533): the now dot sits inside the plot, its line inset by the dot's radius and each dot placed by a calc() (+74 B sparkline, +99 B both).
 * 2026-12-14 (Issue 7078): the shared format core both load gains `bytes` and the compact `relative` (+~0.4 KB).
 * 2026-12-16 (Issue 7365): the frame's tooltip (`spark-tip`): name over value in the top layer, on every hover (+~0.8 KB).
 * 2026-12-26 (Issue 10853): a threshold name takes the roomier edge off the line (+539 B sparkline, +610 B both over the record before).
 * 2026-12-18 (Issue 8197): a run of breaches is one toned stretch and the summary says how long the series was past the rule (+620 B sparkline, +82 B mini bars for the two messages).
 */
const MEASURED = { sparkline: 14667, miniBars: 13148, both: 16898 }
const CEILING_KB = { sparkline: 15.5, miniBars: 14, both: 17.5 }

async function gzOf(entry: string): Promise<number> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    root: PROBE_DIR,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: { write: false, minify: true, lib: { entry, formats: ['es'] } },
  })
  const bundle = Array.isArray(result) ? result[0] : result
  if (bundle === undefined || !('output' in bundle)) throw new Error(`no output for ${entry}`)
  let bytes = 0
  for (const o of bundle.output) if (o.type === 'chunk') bytes += gzipSync(o.code).length
  return bytes
}

describe('Sparkline and MiniBars bytes', () => {
  test.skipIf(NEWEST_PEERS)(
    'gz over base0 is inside the S2 ceilings and the parts ceilings',
    async () => {
      const base0 = await gzOf(BASE0)
      const got = {
        sparkline: (await gzOf(join(PROBE_DIR, 'sparkline.tsx'))) - base0,
        miniBars: (await gzOf(join(PROBE_DIR, 'mini-bars.tsx'))) - base0,
        both: (await gzOf(join(PROBE_DIR, 'both.tsx'))) - base0,
      }
      console.log(JSON.stringify({ base0, ...got }))
      expect(got.sparkline).toBeLessThanOrEqual(ceilingOf(S2.sparkline))
      expect(got.miniBars).toBeLessThanOrEqual(ceilingOf(S2.bar))
      for (const k of ['sparkline', 'miniBars', 'both'] as const) {
        expect(got[k]).toBeLessThanOrEqual(CEILING_KB[k] * KB)
        // The recorded value tracks the build: a ceiling far above it is stale.
        expect(Math.abs(got[k] - MEASURED[k])).toBeLessThanOrEqual(400)
      }
    },
    120_000,
  )
})
