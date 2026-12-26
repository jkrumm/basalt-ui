/**
 * Points a shell layout test at the v3 fixture (`fixture/v3`) and registers its describes.
 */
import { afterAll, describe } from 'bun:test'
import type { ShellSlot } from './shell-slots'
import { providedSlots } from './fixture/v3/registry'

/**
 * Call once per shell test file, before `initLayoutSuite()`. The engine reads the two variables when it
 * boots a suite, and every layout file boots its own, so the variables are set per file and cleared in
 * that file's `afterAll`: a whole-directory run (`test:layout`) keeps every non-shell file on the
 * default fixture, whichever file bun loads first.
 */
export function acquireShellTarget(): void {
  const fixture = new URL('./fixture/v3/', import.meta.url).pathname
  process.env['LAYOUT_FIXTURE_ENTRY'] = `${fixture}main.tsx`
  process.env['LAYOUT_FIXTURE_HTML'] = `${fixture}index.html`
  afterAll(() => {
    delete process.env['LAYOUT_FIXTURE_ENTRY']
    delete process.env['LAYOUT_FIXTURE_HTML']
  })
}

/**
 * A shell describe, skipped only where no browser is installed (`ready`). A slot in `needs` that no
 * fixture scenario provides throws: a skip there would be green on every run.
 */
export function describeShell(
  ready: boolean,
  name: string,
  needs: readonly ShellSlot[],
  body: () => void,
): void {
  const provided = providedSlots()
  const missing = needs.filter((slotName) => !provided.has(slotName))
  if (missing.length > 0) {
    throw new Error(`LAYOUT: no scenario provides ${missing.join(', ')} for "${name}"`)
  }
  const suite = ready ? describe : describe.skip
  suite(name, body)
}
