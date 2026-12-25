import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { graphReached, selectUnit } from './unit-select'

/**
 * The picks on the repo's own test files. Always picked, unlike unit-select.test.ts: a test file that stops naming or
 * importing what it depends on turns this red.
 */
const ROOT = new URL('..', import.meta.url).pathname
const S = 'packages/basalt-ui/src'

function picks(test: string, changed: string): boolean {
  const { always } = selectUnit({
    changed: [changed],
    tests: [test],
    read: (file) => readFileSync(join(ROOT, file), 'utf8'),
    fields: () => [],
  })
  return always.includes(test)
}

test('the eject lint test runs when a primitive or its guard changes: its spawned CLI reads them, no import does', () => {
  for (const file of [S + '/ui/meter.tsx', S + '/ui/meter.guard.ts'])
    expect(picks(S + '/cli/eject/eject.lint.test.ts', file), file).toBe(true)
})

test('the CLI lint tests run when the lint command changes: the hook test and the eject lint test spawn it, no import does', () => {
  const lint = S + '/cli/lint/index.ts'
  for (const test of [S + '/cli/lint/hook.test.ts', S + '/cli/eject/eject.lint.test.ts'])
    expect(picks(test, lint), test).toBe(true)
})

test('the site classes test runs when static.css changes: its generator reads the sheet, no import does', () => {
  expect(picks(S + '/lint/generated/site-classes.test.ts', S + '/css/static.css')).toBe(true)
})

describe('the shot tests, which no directory listing picks', () => {
  const shots = [S + '/cli/shot/film.test.ts', S + '/cli/shot/shot.test.ts']

  test('are reached by import: both from the capture, only shot from the slots', () => {
    expect(graphReached(ROOT, shots, [S + '/cli/shot/capture.ts'])).toEqual(shots)
    expect(graphReached(ROOT, shots, [S + '/ui/slots.ts'])).toEqual([S + '/cli/shot/shot.test.ts'])
  })

  test('are not picked for a button', () => {
    const button = S + '/ui/button.tsx'
    expect(graphReached(ROOT, shots, [button])).toEqual([])
    for (const shot of shots) expect(picks(shot, button), shot).toBe(false)
  })
})
