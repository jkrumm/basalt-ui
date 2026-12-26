/**
 * Points a shell layout test at the v3 fixture (`fixture/v3`) and registers its describes. A case whose
 * slots no registered scenario provides is SKIPPED, with one `skipped: <n> (<missing slots>)` line per
 * describe.
 */
import { afterAll, describe, test } from 'bun:test'
import type { ShellSlot } from './shell-slots'
import { providedSlots } from './fixture/v3/registry'

type TestFn = (...args: Parameters<typeof test>) => void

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
 * A shell describe. It runs only when `needs` is non-empty and every slot in it is provided by the
 * fixture registry; otherwise every case is registered skipped and one `skipped:` line is logged.
 */
export function describeShell(
  ready: boolean,
  name: string,
  needs: readonly ShellSlot[],
  body: (test: TestFn) => void,
): void {
  const provided = providedSlots()
  const missing = needs.filter((slotName) => !provided.has(slotName))
  if (ready && needs.length > 0 && missing.length === 0) {
    describe(name, () => body(test))
    return
  }
  let skipped = 0
  const skipTest: TestFn = (...args) => {
    skipped += 1
    test.skip(...args)
  }
  // A plain describe, not `describe.skip`: bun never runs a skipped describe's callback, so the
  // cases could not be counted. Every case inside is `test.skip`, so none executes. The callback
  // runs after this function returns, hence the log lives inside it.
  describe(name, () => {
    body(skipTest)
    // oxlint-disable-next-line no-console -- a skipped describe must announce what is missing
    console.log(
      `skipped: ${skipped} (${missing.length > 0 ? missing.join(', ') : 'no v3 scenario'})`,
    )
  })
}
