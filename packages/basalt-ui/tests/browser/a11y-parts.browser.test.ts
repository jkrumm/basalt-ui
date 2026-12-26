/**
 * axe in real Chrome, light and dark, over the parts a consumer's page failed: a `Schedule` with past
 * events (color-contrast), a kanban chip with choices (target-size) and `DocumentTabs`
 * (aria-required-children). Only those three rules run.
 *
 * The pages are the gallery stories `cards-schedule`, `kanban-hit-floor` and `document-tabs` (`gallery.tsx`).
 */
// @ts-expect-error Vite's `?raw` import has no declaration under the package's tsconfig.
import axeSource from '../../../../node_modules/axe-core/axe.min.js?raw'
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { Viewport } from './shared'

const DESKTOP: Viewport = { name: 'desktop 1280', width: 1280, height: 800 }
const RULES = ['color-contrast', 'target-size', 'aria-required-children']
const STORIES = [
  ['cards-schedule', '[data-slot="schedule-event"]'],
  ['kanban-hit-floor', '[data-slot="kanban-chip"]'],
  ['document-tabs', '[data-slot="document-tabs"] [role="tab"]'],
] as const

type Axe = {
  run: (
    context: Document,
    options: { runOnly: { type: 'rule'; values: string[] } },
  ) => Promise<{ violations: { id: string; nodes: { html: string; failureSummary: string }[] }[] }>
}

describe.each(STORIES)('%s', (story, ready) => {
  test.each(['light', 'dark'])('passes axe in the %s theme', async (scheme) => {
    const page = await openStory(story, DESKTOP, 'reduce', 'fine')
    await page.raw.waitForSelector(ready)
    await page.raw.evaluate((s) => document.documentElement.setAttribute('data-theme', s), scheme)
    await page.raw.addScriptTag({ content: axeSource })
    // The enter animation and the color transitions end before the colors are read.
    await page.raw.waitForFunction(() =>
      document.getAnimations().every((animation) => animation.playState === 'finished'),
    )
    const violations = await page.raw.evaluate(async (values) => {
      const { axe } = window as unknown as { axe: Axe }
      const result = await axe.run(document, { runOnly: { type: 'rule', values } })
      return result.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => `${n.html} ${n.failureSummary}`).join(' | ')}`,
      )
    }, RULES)
    expect(violations).toEqual([])
  })
})
