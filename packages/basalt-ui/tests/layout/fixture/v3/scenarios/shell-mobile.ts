/**
 * The shell-mobile scenario's declaration: pure data, so the test process can import the registry.
 *
 * It mounts `AppShell` under a memory router with the nav a `FixtureSpec` describes (`sections`,
 * `icons`, `density`, `bodyHeight`) and provides the slots the phone section bar and its tray
 * stamp. It claims any spec with sections that no earlier scenario matched. The render lives in
 * `shell-mobile-mount.tsx`, loaded on mount.
 */
import type { Scenario } from '../registry'

export const shellMobileScenario: Scenario = {
  slots: [
    'shell-sheet-rows',
    'shell-phone-bar',
    'shell-phone-grabber',
    'shell-phone-list',
    'shell-phone-more',
    'shell-phone-search',
    'shell-phone-bar-host',
    'shell-phone-list-scrim',
    'shell-phone-sheet',
    'shell-phone-rail',
  ],
  // Last in the registry: a spec an earlier scenario owns never reaches this one.
  matches: (spec) => spec.sections.length > 0,
  async mount(spec, container) {
    const { mount } = await import('./shell-mobile-mount')
    await mount(spec, container)
  },
}
