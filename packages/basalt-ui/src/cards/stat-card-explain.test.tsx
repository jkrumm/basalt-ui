/** `StatCard`: a sub that wraps, a footer fact that is missing with a reason, and a quantity of a total. */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { StatCardProps } from './contract'
import { isLongFigure } from '../core/frame-figure'
import { PageSummary } from '../page/page-summary'
import { StatCard } from './stat-card'

afterEach(cleanup)

function card(props: Partial<StatCardProps>): void {
  render(<StatCard title="Memory" value={9} {...(props as object)} />)
}
const q = (slot: string): HTMLElement | null => document.querySelector(`[data-slot="${slot}"]`)

describe('StatCard sub lines', () => {
  test('one line is cut with an ellipsis by default, sits on the figure row and reserves one row', () => {
    card({ sub: 'Merged pull requests' })
    expect(q('stat-sub')?.className).toContain('truncate')
    expect(q('stat-sub')?.closest('[data-slot="stat-figure"]')).toBe(q('stat-figure'))
    expect(
      q('stat-card')?.querySelector<HTMLElement>('[style]')?.style.getPropertyValue('--sub-h'),
    ).toBe('20px')
  })

  test('subLines clamps at that many lines and reserves their rows', () => {
    card({ sub: 'A server-written sentence that keeps its figures.', subLines: 3 })
    expect(q('stat-sub')?.className).toContain('line-clamp-3')
    expect(q('stat-sub')?.closest('[data-slot="stat-figure"]')).toBeNull()
    expect(q('stat-sub')?.className).not.toContain('truncate')
    expect(
      q('stat-card')?.querySelector<HTMLElement>('[style]')?.style.getPropertyValue('--sub-h'),
    ).toBe('60px')
  })

  test('the loading skeleton draws a row per line', () => {
    card({ sub: 'x', subLines: 2, phase: 'loading' })
    expect(q('stat-skeleton')?.children.length).toBe(3)
  })
})

describe('StatCard footer fact that is missing', () => {
  test('a null value is a muted dash and a reason opens from a glyph named for the label', () => {
    card({ footer: [{ label: 'Swap', value: null, reason: 'Not reported by this host' }] })
    const dd = document.querySelector('[data-slot="stat-footer"] dd')
    expect(dd?.className).toContain('text-muted-foreground')
    expect(dd?.textContent).toContain('–')
    expect(dd?.textContent).toContain('Not reported by this host')
    expect(dd?.querySelector('[data-slot="info-hint"]')).not.toBeNull()
  })

  test('a null value with no reason has no glyph', () => {
    card({ footer: [{ label: 'Swap', value: null }] })
    expect(document.querySelector('[data-slot="stat-footer"] [data-slot="info-hint"]')).toBeNull()
  })

  test('a present value takes no reason glyph', () => {
    card({ footer: [{ label: 'Swap', value: 3, reason: 'unused' }] })
    expect(document.querySelector('[data-slot="stat-footer"] [data-slot="info-hint"]')).toBeNull()
  })

  test('info puts a definition glyph after the label', () => {
    card({ footer: [{ label: 'Counted', value: 4, info: 'Runs that finished.' }] })
    const dt = document.querySelector('[data-slot="stat-footer"] dt')
    expect(dt?.querySelector('[data-slot="info-hint"]')).not.toBeNull()
    expect(dt?.textContent).toContain('Runs that finished.')
  })

  test('a failed card shows the dash only, the frame says why', () => {
    card({
      footer: [{ label: 'Swap', value: null, reason: 'Not reported' }],
      phase: { tag: 'error', retry: () => undefined },
    })
    expect(
      document.querySelector('[data-slot="stat-footer"] dd [data-slot="info-hint"]'),
    ).toBeNull()
  })
})

const figure = (): HTMLElement | null =>
  q('stat-figure')?.querySelector('[data-basalt-figure]') ?? null

describe('StatCard quantity of a total', () => {
  test('a number with a unit keeps the display size', () => {
    card({ value: 39.7, unit: 'of 64 GB' })
    expect(figure()?.className).not.toContain('text-lg')
  })

  test('a string with words steps down in a narrow card', () => {
    card({ value: '39.7 of 64 GB' })
    expect(figure()?.className).toContain('@max-regular:text-lg')
  })
})

describe('one step-down rule for every figure', () => {
  test('a card figure and a chart figure share the unit weight', () => {
    expect(isLongFigure('39.7', 'of 64 GB')).toBe(false)
    expect(isLongFigure('1,234,567.89', 'EUR')).toBe(true)
  })
})

describe('PageSummary fact with a null value', () => {
  test('draws the muted dash, as a footer fact does', () => {
    render(<PageSummary sentence="12 open" facts={[{ label: 'oldest', value: null }]} />)
    expect(document.body.textContent).toContain('oldest –')
  })
})
