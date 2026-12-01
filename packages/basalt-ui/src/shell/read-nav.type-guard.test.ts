/**
 * The shell hands the core `navAt(nav, locale)`, the declared nav with its labels read: that shape
 * fits the core's own, and the declared one, whose labels may be functions, does not. Checked by tsc;
 * here and not under `core/`, which imports nothing from the router.
 */
import { expect, test } from 'bun:test'
import type { DefinedNav, ReadNavConfig } from '../router/nav/types'
import type { CoreNavConfig } from './core/types'

type Assert<T extends true> = T
type Fits<A, B> = [A] extends [B] ? true : false

export type ReadNavFits = Assert<Fits<ReadNavConfig, CoreNavConfig>>
export type DeclaredNavIsLazy = Assert<Fits<DefinedNav, CoreNavConfig> extends false ? true : false>

test('the read nav fits the core (checked by tsc)', () => {
  expect(true).toBe(true)
})
