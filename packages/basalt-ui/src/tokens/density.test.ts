/**
 * The shipped spacing values: the chart geometry read as JS numbers, and the `--basalt-space-*`
 * declarations `buildPaletteCss()` emits from them.
 */
import { describe, expect, test } from 'bun:test'
import { buildPaletteCss, BASALT } from './core'
import { ROW_LINE_HEIGHT, SPACE, SPACE_STEP } from './palette'

describe('BASALT chart geometry', () => {
  test('its literals are the SPACE_STEP chart steps', () => {
    expect(BASALT.dotR).toBe(SPACE_STEP.chartDotR)
    expect(BASALT.legendGap).toBe(SPACE_STEP.chartLegendGap)
    expect(BASALT.margin).toEqual({
      top: SPACE_STEP.chartMarginTop,
      right: SPACE_STEP.chartMarginRight,
      bottom: SPACE_STEP.chartMarginBottom,
      left: SPACE_STEP.chartMarginLeft,
    })
  })

  // Locks the shipped identity so a SPACE_STEP edit can't silently move chart geometry.
  test('dotR is 5', () => expect(BASALT.dotR).toBe(5))
  test('legendGap is 22', () => expect(BASALT.legendGap).toBe(22))
  test('margin is { top: 12, right: 16, bottom: 30, left: 44 }', () => {
    expect(BASALT.margin).toEqual({ top: 12, right: 16, bottom: 30, left: 44 })
  })
})

describe('the shipped values', () => {
  test('a fractional one-off stays fractional', () => {
    expect(SPACE_STEP.proseInlineCodeInsetY).toBe(1.5)
  })

  test('the input height and the row line-height', () => {
    expect(SPACE.inputHeight).toBe(42)
    expect(ROW_LINE_HEIGHT).toBe(1.54)
  })

  // `AppShell.Main` is the scrollport: a clearance that counted the header would park every
  // scrolled-to heading a whole header too low.
  test('the sticky clearance is stackMd, with no app-header height in it', () => {
    expect(SPACE_STEP.stickyHeaderClearance).toBe(12)
    expect(SPACE_STEP.stickyHeaderClearance).toBe(SPACE.stackMd)
  })
})

/** A value key → the `--basalt-` suffix it is emitted as (`rowInsetX` → `space-row-inset-x`). */
const kebab = (key: string): string =>
  `space-${key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`

describe('the --basalt-space-* declarations', () => {
  const css = buildPaletteCss()

  // Locks the declaration SET: a dropped var would leave the CSS modules that read it unsized, and a
  // new anchor or one-off has to be emitted or listed here as a JS-number read.
  test('one var per value key, minus the JS-number-only reads', () => {
    const emitted = new Set(
      [...css.matchAll(/--basalt-(space-[a-z0-9-]+):/g)].map((m) => m[1] as string),
    )
    // Read straight off the values as a JS number: no `var()` consumer. See `spaceDecls` in `core.ts`.
    const jsNumberOnly = [
      'space-timeline-bullet', // Timeline defaultProps.bulletSize
      'space-progress-bar-size', // Progress defaultProps.size
      'space-table-header-height', // Table.extend styles.th height
      'space-table-row-height', // Table.extend styles.td height
      'space-rail-account-menu-width', // Menu width prop
      'space-rail-settings-menu-width', // Menu width prop
      'space-app-shell-header-height', // AppShell header/navbar props
      'space-app-shell-navbar-width',
      'space-app-shell-navbar-rail-width',
      'space-app-shell-aside-width', // AppShell aside.width prop
      'space-app-shell-aside-rail-width',
      'space-app-shell-inset-expanded', // AppShell padding/px responsive object (gutter trial)
      'space-mobile-nav-bar-height', // AppShell footer.height prop
      'space-mobile-nav-menu-width', // Menu width prop
      'space-chart-legend-gap', // BASALT.legendGap / BASALT.margin / BASALT.dotR — visx SVG props
      'space-chart-margin-top',
      'space-chart-margin-right',
      'space-chart-margin-bottom',
      'space-chart-margin-left',
      'space-chart-dot-r',
    ]

    // `SPACE_SCALE` resolves through the spacing ladder, so it is not part of this contract.
    const expected = [
      ...Object.keys(SPACE).map(kebab),
      ...Object.keys(SPACE_STEP).map(kebab),
      'space-row-line-height',
    ].filter((name) => !jsNumberOnly.includes(name))

    expect([...emitted].toSorted()).toEqual(expected.toSorted())
  })

  // REM, not px: the height follows the reader's root font size.
  test('the input height is emitted in rem', () => {
    expect(css).toContain('--basalt-space-input-height: 2.625rem;')
  })
})
