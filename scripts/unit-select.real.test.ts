import { describe, expect, test } from 'bun:test'
import { graphReached } from './unit-select'

/** The picks on the repo's own test files. Always picked, so a test file that stops being reached turns this red. */
const ROOT = new URL('..', import.meta.url).pathname
const S = 'packages/basalt-ui/src'

describe('the shot tests, which no directory listing picks', () => {
  const shots = [S + '/cli/shot/film.test.ts', S + '/cli/shot/shot.test.ts']

  test('are reached by import from the shot code and the slots, not from a button', () => {
    for (const file of [S + '/cli/shot/capture.ts', S + '/ui/slots.ts'])
      expect(graphReached(ROOT, shots, [file]), file).toEqual(shots)
    expect(graphReached(ROOT, shots, [S + '/ui/button.tsx'])).toEqual([])
  })
})
