/**
 * The block defaults and the fold-key grammar. Ported from the "sidebar block defaults" describe of
 * 2.x `src/shell/mobile-nav-model.test.ts`.
 */
import { describe, expect, test } from 'bun:test'
import type { RailBlock } from '../contract'
import { blockFoldKey, blockPlacement, blockRail, sectionFoldKey } from './block-model'

const icon = () => null

describe('block defaults', () => {
  const progressBlock: RailBlock = { kind: 'progress', id: 'p', label: 'P', value: 0.2 }
  const customBlock: RailBlock = { kind: 'custom', id: 'c', render: () => null }

  test('placement: custom defaults to nav, progress is at the bottom', () => {
    expect(blockPlacement(customBlock)).toBe('nav')
    expect(blockPlacement(progressBlock)).toBe('bottom')
    expect(blockPlacement({ ...customBlock, placement: 'top' })).toBe('top')
  })

  test('rail: a ring for progress, an icon only for a named custom block', () => {
    expect(blockRail(progressBlock)).toBe('ring')
    expect(blockRail(customBlock)).toBe('hidden')
    // The custom block's `collapsed` pair names it on the collapsed rail.
    expect(blockRail({ ...customBlock, collapsed: { label: 'Tree', icon } })).toBe('icon')
  })

  /** The fold keys are a consumer-readable contract: a rename resets every user's rail. */
  test('the fold keys namespace to sidebar-block:<id> / sidebar-section:<section id>', () => {
    expect(blockFoldKey('awaiting')).toBe('sidebar-block:awaiting')
    expect(sectionFoldKey('tools-more')).toBe('sidebar-section:tools-more')
  })
})
