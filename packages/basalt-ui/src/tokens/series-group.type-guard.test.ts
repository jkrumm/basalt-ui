/**
 * V2-SPEC §3: `groupTokens` returns a branded `SeriesGroup` and `BuildPaletteOpts.groups` takes
 * `SeriesGroup[]`, so the `${name}-` key that emits the variables is the one that references them.
 */
import { expect, test } from 'bun:test'
import { buildPaletteCss, groupTokens, seriesTokens } from './index'
import type { SeriesGroup, SeriesInput, SeriesMap } from './index'

const MAP = { a: { light: '#111111', dark: '#eeeeee' } } satisfies SeriesMap
const ACTIVITY = groupTokens('activity', MAP)

buildPaletteCss({ groups: [ACTIVITY] })

// Never called: the bad shapes are compile-time facts only.
export function rejected(): void {
  // @ts-expect-error a string-keyed record is no longer a group list
  buildPaletteCss({ groups: { 'activity-': MAP } })
  // @ts-expect-error a bare series map carries no brand
  buildPaletteCss({ groups: [MAP] })
}

// `keyof` a group is exactly the series names — no brand symbol, no `Extract<…, string>`.
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const keysAreExact: Equal<keyof typeof ACTIVITY, 'a'> = true
const wide = groupTokens('wide', { a: MAP.a, b: MAP.a })
const wideKeysAreExact: Equal<keyof typeof wide, 'a' | 'b'> = true
void [keysAreExact, wideKeysAreExact]

test('the group emits under the prefix it was named with, and its refs point at it', () => {
  expect(buildPaletteCss({ groups: [ACTIVITY] })).toContain('--basalt-activity-a')
  expect(String(ACTIVITY.a)).toBe('var(--basalt-activity-a)')
  expect(Object.keys(ACTIVITY)).toEqual(['a'])
})

test('a hand-built group without the groupTokens payload throws, naming groupTokens', () => {
  const handBuilt: SeriesGroup = { a: ACTIVITY.a }
  expect(() => buildPaletteCss({ groups: [handBuilt] })).toThrow(/must come from groupTokens/)
})

// A ramp entry `{ hue, light?, dark? }` rides beside a `{ light, dark }` pair; the refs are the same.
const MIXED = {
  ok: { hue: 'green', light: 2, dark: 3 },
  bad: { hue: 'red' },
  plain: { light: '#111111', dark: '#eeeeee' },
} satisfies SeriesInput
const mixed = groupTokens('app', MIXED)
const mixedKeysAreExact: Equal<keyof typeof mixed, 'ok' | 'bad' | 'plain'> = true
void mixedKeysAreExact

export function rejectedRampEntries(): void {
  // @ts-expect-error magenta is not a ramp hue
  groupTokens('app', { a: { hue: 'magenta' } })
  // @ts-expect-error 7 is not a ramp step (0 to 4)
  groupTokens('app', { a: { hue: 'green', light: 7 } })
  // @ts-expect-error a ramp entry's sides are steps, not hex strings
  groupTokens('app', { a: { hue: 'green', light: '#fff' } })
}

test('a ramp entry gives the same ref as a pair', () => {
  expect(String(mixed.ok)).toBe('var(--basalt-app-ok)')
  expect(Object.keys(mixed)).toEqual(['ok', 'bad', 'plain'])
})

test('seriesTokens takes a ramp entry', () => {
  expect(String(seriesTokens({ a: { hue: 'blue' } }, 'app-').a)).toBe('var(--basalt-app-a)')
})

test('buildPaletteCss refuses a ramp entry and names tokens:css --extra', () => {
  expect(() => buildPaletteCss({ groups: [mixed] })).toThrow(/ramp entry/)
  expect(() => buildPaletteCss({ groups: [mixed] })).toThrow(/tokens:css --extra/)
})

test('a group of pairs still emits as before', () => {
  expect(buildPaletteCss({ groups: [ACTIVITY] })).toContain('--basalt-activity-a: #')
})
