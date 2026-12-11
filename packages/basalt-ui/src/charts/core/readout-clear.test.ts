/**
 * The cross-axis corner of the hover readout: the y chip at the plot's bottom hangs over the x axis'
 * first tick, the x chip at the plot's left edge over the y gutter's lowest tick; each is blanked
 * only while its chip sits in the corner.
 */
import { describe, expect, test } from 'bun:test'
import type { ChartValue } from '@tanstack/charts/types/core'
import { xTickOpacity, yTickOpacity } from './readout-clear'
import type { Corner, ReadoutFocus } from './readout-clear'

/** x over 0..100, y over 0..200, on a 300 × 200 px plot with the labels in the gutter. */
const corner: Corner = {
  x: (v) => (typeof v === 'number' ? v / 100 : null),
  y: (v) => (typeof v === 'number' ? v / 200 : null),
  plot: () => ({ width: 300, height: 200 }),
  xText: () => '00:00',
  yText: () => '100 %',
  inside: false,
}

const focus = (xValue: number, yValue: number): ReadoutFocus => ({
  primary: { x: 200 + xValue, y: 100 - yValue / 4, xValue, yValue },
})

const xOpacity = xTickOpacity({
  tick: { text: String, anchor: () => 'start', dx: () => undefined },
  readoutText: String,
  fontSize: 11,
  width: 400,
  corner,
})
const yOpacity = yTickOpacity({ fontSize: 11, chip: true, corner })
const xAt = (value: number, f: ReadoutFocus): number =>
  xOpacity({ value, position: 10 + value * 3, focus: f })
const yAt = (value: number, f: ReadoutFocus): number =>
  yOpacity({ value: value as ChartValue, position: 200 - value, focus: f })

describe('the y chip at the plot bottom blanks the first x tick', () => {
  test('first tick centred on the edge, focus at the floor: blanked', () => {
    const centred = xTickOpacity({
      tick: { text: () => '00:00', anchor: () => 'middle', dx: () => undefined },
      readoutText: String,
      fontSize: 11,
      width: 400,
      corner,
    })
    expect(centred({ value: 0, position: 10, focus: focus(60, 2) })).toBe(0)
  })
  test('first tick starting at the edge, the y chip in the gutter: kept', () =>
    expect(xAt(0, focus(60, 2))).toBe(1))
  test('first tick starting at the edge, labels inside the plot under the chip: blanked', () => {
    const inside = xTickOpacity({
      tick: { text: String, anchor: () => 'start', dx: () => undefined },
      readoutText: String,
      fontSize: 11,
      width: 400,
      corner: { ...corner, inside: true },
    })
    expect(inside({ value: 0, position: 10, focus: focus(60, 2) })).toBe(0)
  })
  test('first tick, focus mid-height: kept', () => expect(xAt(0, focus(60, 100))).toBe(1))
  test('a tick far from the left edge: kept', () => expect(xAt(50, focus(80, 2))).toBe(1))
  test('no focus: kept', () => expect(xAt(0, null)).toBe(1))
})

describe('the x chip at the plot left edge blanks the lowest y tick', () => {
  test('lowest tick, focus at the left edge: blanked', () => expect(yAt(0, focus(2, 120))).toBe(0))
  test('lowest tick, focus away from the edge: kept', () => expect(yAt(0, focus(50, 120))).toBe(1))
  test('a higher tick, focus at the left edge: kept', () => expect(yAt(150, focus(2, 40))).toBe(1))
})

describe('a chart that draws no x chip keeps its lowest y tick', () => {
  const silent = yTickOpacity({
    fontSize: 11,
    chip: true,
    corner: { ...corner, xChip: () => false },
  })
  test('focus at the left edge, no x chip: kept', () =>
    expect(silent({ value: 0, position: 200, focus: focus(2, 120) })).toBe(1))
})

describe('without a corner the ticks only follow their own chip', () => {
  const plain = yTickOpacity({ fontSize: 11, chip: true })
  test('the tick on the chip row is blanked', () => {
    const f = focus(50, 100)
    expect(plain({ value: 100, position: f?.primary.y ?? 0, focus: f })).toBe(0)
  })
  test('a tick off the chip row is kept', () => {
    expect(plain({ value: 0, position: 200, focus: focus(2, 120) })).toBe(1)
  })
  test('a tick a line box from the chip row is kept, one nearer blanked', () => {
    const f = focus(50, 100)
    const row = f?.primary.y ?? 0
    expect(plain({ value: 100, position: row + 16, focus: f })).toBe(1)
    // 14.8 px apart at 11 px, the two Nunito line boxes still meet.
    expect(plain({ value: 100, position: row + 14.8, focus: f })).toBe(0)
  })
})

describe('a tick the chip stands clear of is kept', () => {
  // '17:00' and '18:00' chips and a '19:00' tick, 11 px: about 31 px wide each.
  const clock = xTickOpacity({
    tick: { text: () => '19:00', anchor: () => 'middle', dx: () => undefined },
    readoutText: () => '18:00',
    fontSize: 11,
    width: 400,
  })
  const at = (apart: number): number =>
    clock({ value: 19, position: 200 + apart, focus: { primary: { x: 200, y: 50, xValue: 18 } } })
  test('40 px apart, clear of the halo: kept', () => expect(at(40)).toBe(1))
  test('30 px apart, under the chip: blanked', () => expect(at(30)).toBe(0))
})

describe('the corner is measured in px, not as a share of the plot', () => {
  const wide: Corner = { ...corner, plot: () => ({ width: 1600, height: 400 }) }
  const y = yTickOpacity({ fontSize: 11, chip: true, corner: wide })
  const x = xTickOpacity({
    tick: { text: String, anchor: () => 'middle', dx: () => undefined },
    readoutText: String,
    fontSize: 11,
    width: 1700,
    corner: wide,
  })
  test('an x chip 4% in on a wide plot clears the lowest y tick', () =>
    expect(y({ value: 0, position: 400, focus: focus(4, 120) })).toBe(1))
  test('a focus a few percent over the floor keeps the first x tick', () =>
    expect(x({ value: 0, position: 10, focus: focus(60, 10) })).toBe(1))
  test('labels inside the plot stand above the x chip', () => {
    const inside = yTickOpacity({ fontSize: 11, chip: true, corner: { ...corner, inside: true } })
    expect(inside({ value: 0, position: 200, focus: focus(2, 120) })).toBe(1)
  })
})

describe('a label inside the plot is blanked by its own row, not its line', () => {
  const inside = yTickOpacity({ fontSize: 11, chip: true, shift: () => 11 })
  const f = focus(50, 100)
  const row = f?.primary.y ?? 0
  test('the chip 11 px below the line: the label under it is blanked', () => {
    expect(inside({ value: 100, position: row - 11, focus: f })).toBe(0)
  })
  test('the line itself, whose label stands 11 px off the chip row: kept', () => {
    expect(inside({ value: 100, position: row - 40, focus: f })).toBe(1)
  })
})

describe("the y chip blanks by the value it prints: a difference interval's end", () => {
  const printed: ChartValue[] = []
  const stacked: Corner = {
    ...corner,
    inside: true,
    yText: (value) => {
      printed.push(value)
      return String(value)
    },
  }
  const blank = xTickOpacity({
    tick: { text: () => '00:00', anchor: () => 'middle', dx: () => undefined },
    readoutText: String,
    fontSize: 11,
    width: 400,
    corner: stacked,
  })
  // An outer stack segment: its own value is 40, its top ends at 2, where the y chip stands on the floor.
  const outer: ReadoutFocus = {
    primary: {
      x: 260,
      y: 100 - 2 / 4,
      xValue: 60,
      yValue: 40,
      yInterval: 'difference',
      y2Value: 2,
    },
  }
  test('the end at the floor blanks the first tick, measured as the chip prints it', () => {
    expect(blank({ value: 0, position: 10, focus: outer })).toBe(0)
    expect(printed.at(-1)).toBe(2)
  })
  test('a raw value at the floor whose chip end is higher keeps the tick', () =>
    expect(
      blank({
        value: 0,
        position: 10,
        focus: {
          primary: {
            x: 260,
            y: 100 - 40 / 4,
            xValue: 60,
            yValue: 2,
            yInterval: 'difference',
            y2Value: 40,
          },
        },
      }),
    ).toBe(1))
})
