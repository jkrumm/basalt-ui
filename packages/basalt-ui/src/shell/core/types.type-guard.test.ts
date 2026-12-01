/**
 * The core reads the frozen shell contract through its own structural shapes. These rows fail tsc
 * the moment a contract type stops fitting the core, which is when the frame could no longer hand
 * its props to the projector unchanged.
 */
import { expect, test } from 'bun:test'
import type { GlobalAction, AppShellProps, RailBlock } from '../contract'
import type { CoreBlock } from './block-model'
import type { HeaderTierItem } from './header-tiers'
import type { BadgeMap, CoreNavConfig } from './types'

type Assert<T extends true> = T
type Fits<A, B> = [A] extends [B] ? true : false

// The shell reads `AppShellProps['nav']` through `navAt`: `../read-nav.type-guard.test.ts` pins that its result fits.
export type ContractBlockFits = Assert<Fits<RailBlock, CoreBlock>>
export type ContractBadgesFit = Assert<Fits<NonNullable<AppShellProps['badges']>, BadgeMap>>
export type GlobalActionIsTierItem = Assert<Fits<GlobalAction, HeaderTierItem>>

// @ts-expect-error a section without an id has no fold key
export const sectionNeedsId: CoreNavConfig = { sections: [{ label: 'S', items: [] }] }

test('the contract fits the core (checked by tsc)', () => {
  expect(true).toBe(true)
})
