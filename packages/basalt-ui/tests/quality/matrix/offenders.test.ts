/**
 * The meta-test (quality-contract section 4): every assertion has a seeded offender under
 * `offenders/` that it must fail, and the clean page must pass all of them, so an offender fails for
 * its defect and not for the harness. An assertion without an offender is deleted.
 *
 * Runs with the matrix (`BASALT_MATRIX` set); the root `bun test` skips it.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import type { Page } from 'playwright-core'
import { quality } from '../../../src/testing/quality'
import type { PageLike } from '../../../src/testing/quality'
import {
  cellSteps,
  fit,
  forcedColors,
  hitFloor,
  hitOverlap,
  labelOverlap,
  labelCut,
  languageSteps,
  reducedMotion,
} from './assertions'
import { bootMatrix } from './harness'
import { chipFindingsNow } from './hover-shift'
import { parseShard } from './shard'
import { steadyFindings } from './steady'

// A sharded run (BASALT_MATRIX_SHARD, shard.ts) holds this small suite on its first shard only.
const shard = parseShard(process.env['BASALT_MATRIX_SHARD'])
const enabled =
  process.env['BASALT_MATRIX'] !== undefined &&
  process.env['BASALT_MATRIX'] !== '' &&
  (shard === null || shard.index === 1)
const harness = enabled ? await bootMatrix() : null
afterAll(async () => {
  await harness?.close()
}, 30_000)

/** A Playwright `Page` is a `PageLike` as is: this line is the structural-typing proof (tsc). */
const like = (page: Page): PageLike => page

type Case = {
  /** The assertion under test. */
  assertion: string
  offender: string
  run: (page: Page) => Promise<unknown>
  /** What the failure must say, so the offender is failing for its own defect. */
  fails: RegExp
  /** Run `setScheme` on the loaded page first. */
  scheme?: 'dark'
}

const CASES: Case[] = [
  {
    assertion: 'labelCut',
    offender: 'label-cut',
    run: (p) => labelCut(p, ['Benachrichtigungen']),
    fails: /div "Benachrichtigungen" in/,
  },
  {
    assertion: 'axe',
    offender: 'axe-image-alt',
    run: (p) => quality.axe(like(p)),
    fails: /image-alt \(critical\)/,
  },
  {
    assertion: 'axe (overlay open)',
    offender: 'axe-overlay',
    run: (p) => quality.axe(like(p), { overlays: ['dialog'] }),
    fails: /button-name[\s\S]*|with the dialog open/,
  },
  {
    assertion: 'axe (opener opens nothing)',
    offender: 'axe-overlay-none',
    run: (p) => quality.axe(like(p), { overlays: ['dialog'] }),
    fails: /the dialog opener opened nothing/,
  },
  {
    assertion: 'overflow',
    offender: 'overflow',
    run: (p) => quality.overflow(like(p)),
    fails: /document scrollWidth 20\d\d/,
  },
  {
    assertion: 'ringWalk (none)',
    offender: 'ring-none',
    run: (p) => quality.ringWalk(like(p)),
    fails: /no focus outline/,
  },
  {
    assertion: 'ringWalk (translucent)',
    offender: 'ring-translucent',
    run: (p) => quality.ringWalk(like(p)),
    fails: /translucent|under 3:1/,
  },
  {
    assertion: 'ringWalk (clipped)',
    offender: 'ring-clipped',
    run: (p) => quality.ringWalk(like(p)),
    fails: /clipped by div/,
  },
  {
    assertion: 'ringWalk (same-named stops)',
    offender: 'ring-duplicate',
    run: (p) => quality.ringWalk(like(p)),
    fails: /no focus outline/,
  },
  {
    assertion: 'ringWalk (group ring thin)',
    offender: 'ring-group-thin',
    run: (p) => quality.ringWalk(like(p)),
    fails: /outline 1px is thinner than 2px/,
  },
  {
    assertion: 'ringWalk (stretched ring)',
    offender: 'ring-stretched',
    run: (p) => quality.ringWalk(like(p)),
    fails:
      /(?=[\s\S]*Thin stretched": outline 1px is thinner than 2px)(?=[\s\S]*Dot only": no focus outline)(?=[\s\S]*Not rendered": no focus outline)[\s\S]*Below the fold": no focus outline/,
  },
  {
    assertion: 'focusNotObscured',
    offender: 'focus-obscured',
    run: (p) => quality.focusNotObscured(like(p)),
    fails: /covered at/,
  },
  {
    assertion: 'textSpacing',
    offender: 'text-spacing',
    run: (p) => quality.textSpacing(like(p)),
    fails: /text clipped/,
  },
  {
    assertion: 'textOverflow',
    offender: 'text-overflow',
    run: (p) => quality.textOverflow(like(p)),
    fails:
      /(?=[\s\S]*planted-ellipsis: ellipsised)(?=[\s\S]*planted-wide: wider than its box)(?=[\s\S]*planted-screen: leaves the screen)(?=[\s\S]*planted-clamp: clipped)(?=[\s\S]*planted-nested > span: ellipsised)(?=[\s\S]*planted-escaped: leaves the screen)(?=[\s\S]*planted-field: "a label far too long" is clipped)/,
  },
  {
    assertion: 'overflow (no frames)',
    offender: 'no-frames',
    run: (p) => quality.overflow(like(p), { widths: [390] }),
    fails: /stopped drawing frames after the resize to 390px/,
  },
  {
    assertion: 'setScheme',
    offender: 'no-theme',
    run: (p) => quality.setScheme(like(p), 'dark'),
    fails: /expected data-theme="dark"/,
    scheme: 'dark',
  },
  {
    assertion: 'forcedColors',
    offender: 'forced-colors',
    run: forcedColors,
    fails: /frame vanishes/,
  },
  { assertion: 'fit', offender: 'fit', run: fit, fails: /overflows its box/ },
  {
    assertion: 'reducedMotion',
    offender: 'reduced-motion',
    run: reducedMotion,
    fails: /animations run under/,
  },
  {
    assertion: 'hitFloor',
    offender: 'hit-floor',
    run: (p) => hitFloor(p, 'fine'),
    fails: /smaller than the floor/,
  },
  { assertion: 'hitOverlap', offender: 'hit-overlap', run: hitOverlap, fails: /hit boxes overlap/ },
  {
    assertion: 'labelOverlap',
    offender: 'label-overlap',
    run: labelOverlap,
    fails: /"Einstellungen speichern" x "Abbrechen"/,
  },
  {
    assertion: 'hoverChips (over a tick)',
    offender: 'hover-chip-covers-tick',
    run: hoverChips,
    fails: /the x chip "06:00" covers the tick label "06:00"/,
  },
  {
    assertion: 'hoverChips (repeated)',
    offender: 'hover-chip-repeated',
    run: hoverChips,
    fails: /the x chip "06:00" is drawn on two charts stacked/,
  },
  {
    assertion: 'steady (popup trigger)',
    offender: 'steady-popup-shift',
    run: steady,
    fails: /open: button\[trigger\] "Actions" opening moved/,
  },
  {
    assertion: 'steady (unmarked popup trigger)',
    offender: 'steady-overlay-shift',
    run: steady,
    fails: /open: button\[trigger\] "Filters" opening moved/,
  },
  {
    assertion: 'steady (unmarked menu in the flow)',
    offender: 'steady-menu-shift',
    run: steady,
    fails: /open: button\[trigger\] "Sort" opening moved/,
  },
]

/** The hover guard's chip check, as an assertion: throws what it names. */
async function hoverChips(page: Page): Promise<void> {
  const found = await chipFindingsNow(page)
  if (found.length > 0) throw new Error(found.join('\n'))
}

async function steady(page: Page): Promise<void> {
  const found = await steadyFindings(page)
  if (found.length > 0) throw new Error(found.map((f) => `${f.kind}: ${f.text}`).join('\n'))
}

async function openOffender(name: string): Promise<Page> {
  if (harness === null) throw new Error('no harness')
  const page = await harness.open({ width: 1280, height: 800 })
  await page.goto(harness.offenderUrl(name))
  return page
}

describe.skipIf(harness === null)('seeded offenders', () => {
  test.each(CASES)(
    '$assertion fails on offenders/$offender',
    async (c) => {
      const page = await openOffender(c.offender)
      try {
        // Not `expect(promise).rejects`: under bun it was observed to stall on a promise that Playwright settles.
        const error = await c.run(page).then(
          () => null,
          (thrown: unknown) => thrown,
        )
        expect(error, `${c.offender} did not fail ${c.assertion}`).toBeInstanceOf(Error)
        expect((error as Error).message).toMatch(c.fails)
      } finally {
        await page.context().close()
      }
    },
    170_000,
  )

  test('every assertion of the matrix has an offender', () => {
    const covered = CASES.map((c) => c.assertion.split(' ')[0])
    // A step only builds its closure here, so no page is needed to read the names.
    const page = {} as Page
    const names = [
      ...cellSteps(page, { pointer: 'fine', pseudo: true }).map((step) => step.name),
      ...languageSteps(page, [], false).map((step) => step.name),
      // The shipped assertions no step runs, and the hover and steady guards' checks.
      ...Object.keys(quality),
      'hoverChips',
    ]
    for (const name of new Set(names)) {
      expect(covered).toContain(name)
    }
  })

  test('labelCut passes a row a rows panel leaves out, not one its edge cuts through', async () => {
    const page = await openOffender('label-cut-rows')
    try {
      expect(await labelCut(page, ['Benachrichtigungen'])).toBe(1)
      await page.addStyleTag({ content: '.rows { height: 50px }' })
      const error = await labelCut(page, ['Benachrichtigungen']).then(
        () => null,
        (thrown: unknown) => thrown,
      )
      expect(String(error)).toContain('labelCut')
    } finally {
      await page.context().close()
    }
  })

  test('textOverflow passes what is no cut text, and what allow excuses', async () => {
    const page = await openOffender('text-overflow-clean')
    try {
      await quality.textOverflow(like(page), { allow: ['.deliberate'] })
    } finally {
      await page.context().close()
    }
  }, 170_000)

  test('textSpacing passes a box that was clipped before the spacing', async () => {
    const page = await openOffender('text-spacing-before')
    try {
      await quality.textSpacing(like(page))
    } finally {
      await page.context().close()
    }
  }, 170_000)

  test('the steady guard passes a disclosure that opens in place', async () => {
    const page = await openOffender('steady-disclosure')
    try {
      await steady(page)
    } finally {
      await page.context().close()
    }
  }, 170_000)

  test('the clean page passes every assertion', async () => {
    const page = await openOffender('clean')
    try {
      const page_like = like(page)
      await quality.setScheme(page_like, 'light')
      await quality.axe(page_like)
      await quality.ringWalk(page_like)
      await quality.focusNotObscured(page_like)
      await quality.textSpacing(page_like)
      // The one ellipsis on the clean page is deliberate: also the proof that `allow` excuses it.
      await quality.textOverflow(page_like, { allow: ['.fit'] })
      await forcedColors(page)
      await fit(page)
      await labelCut(page, ['clean'])
      await reducedMotion(page)
      await hitFloor(page, 'fine')
      await hitOverlap(page)
      await labelOverlap(page)
      await hoverChips(page)
      // Last, as in a matrix cell: a hit test after its resizes can hang headless Chrome (assertions.ts).
      await quality.overflow(page_like)
    } finally {
      await page.context().close()
    }
  }, 170_000)
})
