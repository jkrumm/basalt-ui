/**
 * `DiffView`: one line per file it does not draw, the patch as text on the server, and the drawn diff
 * in the renderer's shadow root. Geometry, colors and the long-task budget are the layout suite's.
 */
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { BasaltProvider } from '../core/provider'
import { de } from '../messages/de'
import { DiffView } from './diff-view'
import { BINARY, CHANGE, EMPTY_FILE, RENAME, bigPatch } from './fixtures.test-support'

afterEach(cleanup)

const text = (patch: string): string =>
  render(<DiffView patch={patch} />).container.firstElementChild?.textContent ?? ''

describe('DiffView — one line', () => {
  test('binary, empty, renamed and too large each say so', () => {
    expect(text(BINARY)).toBe('logo.png: binary file, not shown.')
    cleanup()
    expect(text(EMPTY_FILE)).toBe('.gitkeep: no changes to show.')
    cleanup()
    expect(text(RENAME)).toBe('Renamed from src/old name.ts to src/new name.ts, content unchanged.')
    cleanup()
    expect(text(bigPatch(12_000))).toMatch(/^big\.ts: the diff is [\d,.]+ KB, too large to show\.$/)
  })
})

const TWO_HUNKS = `${CHANGE}@@ -40,1 +40,1 @@
-a
+b
`

describe('DiffView — the diff', () => {
  test('the server render holds the whole patch as text', () => {
    const html = renderToString(<DiffView patch={bigPatch(300)} />)
    expect(html).toContain('+let v299 = 2')
  })

  test("the folded stretch is named in the provider's language", async () => {
    const { container } = render(
      <BasaltProvider locale="de" messages={de}>
        <DiffView patch={TWO_HUNKS} />
      </BasaltProvider>,
    )
    await waitFor(
      () =>
        expect(container.querySelector('diffs-container')?.shadowRoot?.textContent).toContain(
          '36 unveränderte Zeilen',
        ),
      { timeout: 10_000 },
    )
  })

  test('the server render carries the patch as text', () => {
    expect(renderToString(<DiffView patch={CHANGE} />)).toContain('return a + b + 0')
  })

  test('the renderer draws both sides into its shadow root', async () => {
    const { container } = render(<DiffView patch={CHANGE} />)
    await waitFor(
      () => {
        const shadow = container.querySelector('diffs-container')?.shadowRoot
        expect(shadow?.textContent).toContain('return a + b + 0')
        expect(shadow?.querySelector('[data-indicators="classic"]')).not.toBeNull()
      },
      { timeout: 10_000 },
    )
  })
})
