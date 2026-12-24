import { describe, expect, test } from 'bun:test'
import { xScaleFor } from './scales'
import { xGuide, xTickLabelList } from './compile'
import { chipRepeatsTick } from './readout-clear'
import { rowsFit, twoLines, wholeName } from './category-labels'

type Label = { value: string }
type Guide = {
  axis: {
    ticks: { format: (v: string) => string }
    tickLabels: { dy?: (at: Label) => number }
  }
  wrapped?: { axis: { ticks: { values: number[]; format: (v: number) => string } } }
}

const guideOf = (names: string[], width: number, band = true) =>
  xGuide({
    model: xScaleFor<string>(names, band),
    xTicks: undefined,
    cls: 'narrow',
    width,
    yRoom: 0,
  }) as unknown as Guide

const printed = (guide: Guide, names: string[]) => names.map((n) => guide.axis.ticks.format(n))

describe('a category name breaks at a space or a soft hyphen', () => {
  const chars = (s: string) => s.length

  test('at the break that leaves the narrowest wider line', () => {
    expect(twoLines('Net new annual revenue', chars)).toEqual(['Net new', 'annual revenue'])
  })

  test('a soft hyphen prints a hyphen at the break and nothing elsewhere', () => {
    expect(twoLines('Infra\u00adstructure', chars)).toEqual(['Infra-', 'structure'])
    expect(wholeName('Infra\u00adstructure')).toBe('Infrastructure')
  })

  test('a single word has no break', () => {
    expect(twoLines('Expansion', chars)).toBeNull()
  })

  test('two rows compare each label with the one two places before', () => {
    const spans = [0, 30, 60].map((left) => ({ left, width: 40 }))
    expect(rowsFit(spans, 1, 8)).toBe(false)
    expect(rowsFit(spans, 2, 8)).toBe(true)
  })
})

describe('a category axis keeps its names whole', () => {
  test('names that fit keep one line and one row', () => {
    const names = ['Mon', 'Tue', 'Wed']
    const guide = guideOf(names, 330)
    expect(printed(guide, names)).toEqual(names)
    expect(guide.axis.tickLabels.dy).toBeUndefined()
    expect(guide.wrapped).toBeUndefined()
  })

  test('a soft hyphen takes no room: names that fit whole stay on one row', () => {
    const names = [
      'Infra\u00ad\u00ad\u00ad\u00ad\u00ad\u00adstructure',
      'Documentation',
      'Security',
    ]
    const guide = guideOf(names, 260)
    expect(guide.axis.tickLabels.dy).toBeUndefined()
    expect(guide.wrapped).toBeUndefined()
  })

  test('single words on a narrow plot step onto two alternating rows', () => {
    const names = ['New', 'Expansion', 'Contraction', 'Churn', 'Net']
    const guide = guideOf(names, 270)
    expect(printed(guide, names)).toEqual(names)
    const drop = names.map((value) => guide.axis.tickLabels.dy?.({ value }) ?? 0)
    expect(drop.map((dy) => dy > 0)).toEqual([false, true, false, true, false])
  })

  test('names with a space break over two lines before they step', () => {
    const names = ['New sales', 'Upsell revenue', 'Downgrade loss', 'Lost accounts', 'Net']
    const guide = guideOf(names, 390)
    expect(printed(guide, names)).toEqual(['New sales', 'Upsell', 'Downgrade', 'Lost', 'Net'])
    const second = guide.wrapped?.axis.ticks
    expect(second?.values.map((v) => second.format(v))).toEqual([
      '',
      'revenue',
      'loss',
      'accounts',
      '',
    ])
    expect(guide.axis.tickLabels.dy).toBeUndefined()
  })

  test('a broken name is still its own tick to a readout, at its wider line', () => {
    const names = ['New sales', 'Upsell revenue', 'Downgrade loss', 'Lost accounts', 'Net']
    const ticks = xTickLabelList({
      model: xScaleFor<string>(names, true),
      xTicks: undefined,
      cls: 'narrow',
      width: 390,
      yRoom: 0,
    })
    expect(chipRepeatsTick('Upsell revenue', 'Upsell revenue', ticks)).toBe(true)
    expect(ticks[1]?.text).toBe('revenue')
  })

  test('a name with a soft hyphen on a stepped row is still its own tick to a readout', () => {
    const names = ['Infra\u00adstructure', 'Expansion', 'Contraction', 'Churn', 'Net']
    const ticks = xTickLabelList({
      model: xScaleFor<string>(names, true),
      xTicks: undefined,
      cls: 'narrow',
      width: 270,
      yRoom: 0,
    })
    expect(chipRepeatsTick('Infra\u00adstructure', 'Infra\u00adstructure', ticks)).toBe(true)
  })

  test('a name broken at its soft hyphen is its own tick to a readout', () => {
    const names = ['Infra\u00adstructure', 'Documen\u00adtation', 'Secu\u00adrity']
    const ticks = xTickLabelList({
      model: xScaleFor<string>(names, true),
      xTicks: undefined,
      cls: 'narrow',
      width: 220,
      yRoom: 0,
    })
    expect(ticks[0]?.name).toBe(names[0])
    expect(chipRepeatsTick(names[0] as string, names[0] as string, ticks)).toBe(true)
  })
})
