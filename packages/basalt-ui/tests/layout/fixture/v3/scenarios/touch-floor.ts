/**
 * The touch-floor scenario's declaration: every part a thumb presses in one `AppShell` page, for the
 * 44 px floor on a touch tablet. The render lives in `touch-floor-mount.tsx`, loaded on mount.
 */
import type { FixtureSpec } from '../../spec'
import type { Scenario } from '../registry'

export type TouchFloorSpec = FixtureSpec & {
  touchFloor?: {
    /** The persisted rail state to start from. */
    rail?: 'collapsed' | 'expanded'
    /** Opens the command palette over the page. */
    palette?: boolean
    /** A narrow page, so `SplitPage` shows its detail with the back link. */
    split?: boolean
    /** `layout="top"`: the nav row in the header. */
    top?: boolean
    /** The table windows its rows, the other body path. */
    virtual?: boolean
    /** `AppShell railOpens="over"`: the folded rail opens over the page. */
    over?: boolean
    /** `AppShell denseRail`. */
    dense?: boolean
    /** A rail `list` block: its label line with a short "more" link, a head and one row. */
    list?: boolean
  }
}

export const touchFloorScenario: Scenario = {
  slots: ['shell-header', 'shell-rail', 'page-bar', 'tabs-tab', 'split-page'],
  matches: (spec) => (spec as TouchFloorSpec).touchFloor !== undefined,
  async mount(spec, container) {
    const { mount } = await import('./touch-floor-mount')
    await mount(spec, container)
  },
}
