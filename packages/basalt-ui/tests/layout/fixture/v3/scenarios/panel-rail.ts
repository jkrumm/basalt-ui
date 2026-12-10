/**
 * The panel-rail scenario's declaration: pure data, so the test process can import the registry.
 *
 * It matches its own `panelRail` field and provides no shell slot: `PanelRail` is a screen's own
 * frame, with no `AppShell`. The render lives in `panel-rail-mount.tsx`, loaded on mount.
 */
import type { FixtureSpec } from '../../spec'
import type { Scenario } from '../registry'

/** A shell-less screen with a 64 px bar, a centred surface taller than the window and four panels. */
export type PanelRailSpec = FixtureSpec & { panelRail?: Record<string, never> }

export const panelRailScenario: Scenario = {
  slots: [],
  matches: (spec) => (spec as PanelRailSpec).panelRail !== undefined,
  async mount(spec, container) {
    const { mount } = await import('./panel-rail-mount')
    await mount(spec, container)
  },
}
