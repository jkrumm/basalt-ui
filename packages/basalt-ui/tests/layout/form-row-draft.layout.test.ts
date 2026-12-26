/**
 * A restored draft never hides a `FormRow` (docs/v3/issues/cycles/v3-state-1-draft-formrow.json,
 * state cycle 1 finding state-1.4). The record reopens in a `Sheet` on first mount, `useFormDraft`
 * restores an amount that differs from the server value, and every field of the row keeps a
 * non-zero height at 1800 and 390 px.
 *
 * The cause was Chrome's: a size container (`@container`) that is a direct child of a `<fieldset>`
 * lost the layout of its whole subtree (0 px, normal computed `display`) when one commit, after a
 * forced layout, both showed the "Draft restored" line before it and changed an input inside it.
 * `FormRow` was that container, inside the form's `Fieldset`; its container is now its own fieldset.
 *
 * Self-contained like `form-field`: `fixture/form-row-draft.css` is compiled with the Tailwind CLI
 * into a temp directory and `fixture/form-row-draft-fixture.tsx` is bundled in memory.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  PHONE,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const WIDE_1800: Viewport = { name: 'wide desktop', width: 1800, height: 1200 }
const VIEWPORTS: Viewport[] = [WIDE_1800, PHONE]
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'form-row-draft',
      css: join(FIXTURE_DIR, 'form-row-draft.css'),
      entry: join(FIXTURE_DIR, 'form-row-draft-fixture.tsx'),
    }),
  )
})

layout('a restored draft in a Sheet leaves every FormRow field visible', () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.width} px`, async () => {
      const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'no-preference', 'fine')
      await page.raw.waitForFunction(
        () =>
          document.querySelector('output')?.textContent === 'Draft restored from this device.' &&
          document.querySelector<HTMLInputElement>('[data-slot="number-field"] input')?.value ===
            '€4,321.00',
      )
      await page.settle()
      const heights = await page.raw.evaluate(() => {
        const row = document.querySelector<HTMLElement>('[data-slot="form-row"]')!
        const fields = [...row.querySelectorAll<HTMLElement>('[data-slot="field"]')]
        return {
          row: row.getBoundingClientRect().height,
          fields: fields.map((field) => ({
            label: field.querySelector('[data-slot="field-label"]')?.textContent ?? '',
            height: field.getBoundingClientRect().height,
          })),
        }
      })
      expect(heights.fields.map((f) => f.label)).toEqual(['Status', 'Amount (EUR)'])
      expect(heights.row).toBeGreaterThan(0)
      expect(heights.fields.filter((f) => f.height === 0)).toEqual([])
    })
  }
})
