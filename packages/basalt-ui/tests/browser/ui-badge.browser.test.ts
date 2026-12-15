/**
 * Badge contrast in real Chrome: every `Badge` tone, `CountBadge` form and `DeltaBadge` tone on the
 * page ground and inside a `Card`, in both color schemes. Asserted here because happy-dom has no color
 * computation: axe's `color-contrast` rule finds nothing, so a consumer that gates on axe can use every
 * tone. `badge.contrast.test.ts` holds the derived-palette ratios; this suite holds what the browser paints.
 */
import { describe, expect, test } from 'vitest'
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { DESKTOP_1440 } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

async function open(scheme: 'light' | 'dark'): Promise<LayoutPage> {
  const page = await openStory('ui-badge', DESKTOP_1440, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-slot="badge"]')
  await page.raw.evaluate((s) => document.documentElement.setAttribute('data-theme', s), scheme)
  await page.settle()
  return page
}

describe('Badge contrast', () => {
  for (const scheme of ['light', 'dark'] as const)
    for (const ground of ['page', 'card'] as const)
      test(`axe color-contrast passes for every chip on the ${ground}, ${scheme}`, async () => {
        const page = await open(scheme)
        await page.raw.addScriptTag({ content: axeSource })
        const violations = await page.raw.evaluate(async (testid) => {
          const axe = (
            window as unknown as {
              axe: {
                run: (
                  ctx: string,
                  opts: { runOnly: string[] },
                ) => Promise<{
                  violations: {
                    id: string
                    nodes: { html: string; any: { message: string }[] }[]
                  }[]
                }>
              }
            }
          ).axe
          const result = await axe.run(`[data-testid="${testid}"]`, {
            runOnly: ['color-contrast'],
          })
          return result.violations.flatMap((v) =>
            v.nodes.map((n) => `${n.html} :: ${n.any.map((a) => a.message).join('; ')}`),
          )
        }, `ui-badge-${ground}`)
        expect(violations).toEqual([])
      })
})
