import { describe, expect, test } from 'bun:test'
import { createStageView, layoutFrames, oneToOneScale, wheelFactor } from './stage-view'
import type { StageContext } from './stage-view'

const cell = { width: 900, height: 600 }
const context = (over: Partial<StageContext> = {}): StageContext => ({
  aspects: [1.5],
  cell,
  oneToOne: 4,
  ...over,
})
const stage = (over: Partial<StageContext> = {}) => {
  const view = createStageView()
  view.setContext(context(over))
  return view
}
const notch = wheelFactor({ deltaY: -100, deltaMode: 0 })

describe('createStageView', () => {
  test('six zoomAbout calls in one task equal six notches', () => {
    const view = stage()
    for (let i = 0; i < 6; i++) view.zoomAbout(notch, { px: 0, py: 0 })
    expect(view.live().scale).toBeCloseTo(2 ** (600 * 0.0022), 10)
  })

  test('the scale stays in 1..oneToOne * 1.5', () => {
    const view = stage()
    view.zoomAbout(100, { px: 0, py: 0 })
    expect(view.live().scale).toBe(6)
    view.zoomAbout(0.001, { px: 0.4, py: 0.4 })
    expect(view.live()).toEqual({ scale: 1, ox: 0, oy: 0 })
  })

  test('the point under the pointer stays', () => {
    const view = stage()
    const point = { px: 0.2, py: -0.1 }
    view.zoomAbout(2, point)
    const before = view.live()
    view.zoomAbout(1.7, point)
    const after = view.live()
    expect((point.px - after.ox) / after.scale).toBeCloseTo(
      (point.px - before.ox) / before.scale,
      10,
    )
    expect((point.py - after.oy) / after.scale).toBeCloseTo(
      (point.py - before.oy) / before.scale,
      10,
    )
  })

  test('offsets are clamped against the tightest of mixed aspects', () => {
    // In a 900x600 cell the 3:2 photo fills it; the 2:3 one is 400x600 and only pans across from 2.25.
    const view = stage({ aspects: [1.5, 2 / 3] })
    view.zoomAbout(2, { px: 0, py: 0 })
    view.panBy(9, 9)
    expect(view.live()).toEqual({ scale: 2, ox: 0, oy: 0.5 })
    view.zoomAbout(2, { px: 0, py: 0 })
    view.panBy(-9, -9)
    expect(view.live()).toEqual({ scale: 4, ox: -(4 - 900 / 400) / 2, oy: -1.5 })
  })

  test('actual follows oneToOne through resizes until a gesture', () => {
    const view = stage()
    view.actual()
    expect(view.live().scale).toBe(4)
    view.setContext(context({ oneToOne: 2 }))
    expect(view.live().scale).toBe(2)
    view.resetPan()
    view.setContext(context({ oneToOne: 3 }))
    expect(view.live().scale).toBe(3)
    view.panBy(0.1, 0)
    view.setContext(context({ oneToOne: 5 }))
    expect(view.live().scale).toBe(3)
  })

  test('toggle goes to actual and back to fit', () => {
    const view = stage()
    view.toggle()
    expect(view.live().scale).toBe(4)
    view.toggle()
    expect(view.live()).toEqual({ scale: 1, ox: 0, oy: 0 })
  })

  test('subscribers hear changes only', () => {
    const view = stage()
    let calls = 0
    const stop = view.subscribe(() => calls++)
    const first = view.live()
    view.fit()
    view.panBy(1, 1)
    expect(view.live()).toBe(first)
    view.zoomAbout(2, { px: 0, py: 0 })
    stop()
    view.fit()
    expect(calls).toBe(1)
  })
})

describe('wheelFactor and oneToOneScale', () => {
  test('a line counts 16 px', () => {
    expect(wheelFactor({ deltaY: -3, deltaMode: 1 })).toBe(
      wheelFactor({ deltaY: -48, deltaMode: 0 }),
    )
  })

  test('oneToOne is at least 1', () => {
    expect(oneToOneScale(6000, 1000, 2)).toBe(3)
    expect(oneToOneScale(800, 1000, 2)).toBe(1)
    expect(oneToOneScale(800, 0, 2)).toBe(1)
  })
})

describe('layoutFrames', () => {
  test('takes the columns that draw the frames largest', () => {
    expect(layoutFrames(4, { width: 1600, height: 900 }, 1.5).columns).toBe(2)
    expect(layoutFrames(3, { width: 1800, height: 400 }, 1.5).columns).toBe(3)
    expect(layoutFrames(2, { width: 600, height: 1200 }, 1.5).columns).toBe(1)
  })

  test('fits and centres each photo in its cell, 4 px apart', () => {
    const { cell: box, frames } = layoutFrames(2, { width: 1004, height: 500 }, 1)
    expect(box).toEqual({ width: 500, height: 500 })
    expect(frames).toEqual([
      { x: 0, y: 0, width: 500, height: 500 },
      { x: 504, y: 0, width: 500, height: 500 },
    ])
    expect(layoutFrames(0, { width: 100, height: 100 }, 1).frames).toEqual([])
  })
})
