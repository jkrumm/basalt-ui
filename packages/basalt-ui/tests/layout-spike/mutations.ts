/**
 * One changed expected value per file, the same text in both ports; `test` is the only test it may turn red.
 * Where a file's tests are generated in a loop, the new value is conditional so one test gets it.
 */
export type Mutation = { file: string; test: string; find: string; replace: string }

export const MUTATIONS: Mutation[] = [
  {
    file: 'static-tabs',
    test: 'static-tabs > static tabs > without the script every panel shows under its name and the tab row is hidden',
    find: `toBe('"bun"')`,
    replace: `toBe('"npm"')`,
  },
  {
    file: 'page-bar-tabs',
    test: 'page-bar-tabs > PageBar: a view row too full for the band > 1440: every view is reached by the arrows, and nothing covers + View',
    find: 'toBe(6)',
    replace: 'toBe(viewport.width === 1440 ? 7 : 6)',
  },
  {
    file: 'option-list',
    test: 'option-list > option list, windowed > the first key typed into a closed combobox already filters the list it opens',
    find: `toEqual(['Lyon'])`,
    replace: `toEqual(['Paris'])`,
  },
  {
    file: 'ui-context-menu',
    test: 'ui-context-menu > ContextMenu > expanded 1440 > Shift+F10 opens it on the focused part, Escape closes it and returns focus',
    find: 'expect(firstFocused).toBe(true)',
    replace: 'expect(firstFocused).toBe(viewport.width !== 1440)',
  },
  {
    file: 'ui-date',
    test: 'ui-date > DatePicker and DateRangePicker > expanded 1440 > clicking the 20th reports the 20th, shows it, and closes the calendar',
    find: `toContain('Nov 20')`,
    replace: `toContain(viewport.width === 1440 ? 'Nov 21' : 'Nov 20')`,
  },
  {
    file: 'meter-links',
    test: 'meter-links > linked meter parts > legend links take Tab and Enter; the track and legend navigate on click',
    find: `toBe('3 Running')`,
    replace: `toBe('4 Running')`,
  },
  {
    file: 'toast-shell',
    test: 'toast-shell > toast above the section bar > on a desktop the toast keeps its 1rem offset and no bar height is published',
    find: 'toBeCloseTo(16, 0)',
    replace: 'toBeCloseTo(18, 0)',
  },
  {
    file: 'remote-pad',
    test: 'remote-pad > RemotePad key layout > equal gaps in a 390px container',
    find: 'toBeCloseTo(8, 1)',
    replace: 'toBeCloseTo(width === 390 ? 9 : 8, 1)',
  },
  {
    file: 'shell-slots',
    test: 'shell-slots > SHELL_SLOTS > every v3 selector is exactly its own data-slot',
    find: 'toBe(`[data-slot="${name}"]`)',
    replace: 'toBe(`[data-slot="${name}x"]`)',
  },
  {
    file: 'kit-expr14-stat-card',
    test: 'kit-expr14-stat-card > a StatCard string value at 358 px is not ellipsised when it fits smaller > the short name "Gate flake" beside its delta pill and status is whole',
    find: `startsWith('Gate flake')`,
    replace: `startsWith('Gate flakes')`,
  },
]
