import { describe, expect, it } from 'bun:test'

import { deltaEOk, deltaEOkCvd, hexToOklab } from './oklab'

const near = (actual: number, expected: number, eps = 1e-4) =>
  expect(Math.abs(actual - expected)).toBeLessThan(eps)

// Reference values: Ottosson, "A perceptual color space for image processing" (the sRGB primaries'
// OKLab coordinates published beside the definition).
describe('hexToOklab', () => {
  it.each([
    ['#ffffff', 1, 0, 0],
    ['#000000', 0, 0, 0],
    ['#ff0000', 0.62796, 0.22486, 0.12585],
    ['#00ff00', 0.86644, -0.23389, 0.17943],
    ['#0000ff', 0.45201, -0.03246, -0.31153],
  ])('%s', (hex, L, a, b) => {
    const lab = hexToOklab(hex)
    near(lab.L, L, 1e-3)
    near(lab.a, a, 1e-3)
    near(lab.b, b, 1e-3)
  })

  it('accepts #rgb shorthand', () => {
    expect(hexToOklab('#f00')).toEqual(hexToOklab('#ff0000'))
  })
})

describe('deltaEOk', () => {
  it('is Euclidean OKLab scaled by 100', () => {
    near(deltaEOk('#000000', '#ffffff'), 100, 1e-6)
    expect(deltaEOk('#336699', '#336699')).toBe(0)
  })
})

// Machado, Oliveira & Fernandes (2009), severity 1.0, applied in linear RGB.
describe('deltaEOkCvd', () => {
  it('collapses red and green under deuteranopia far below their normal-vision distance', () => {
    const normal = deltaEOk('#cc3333', '#33aa33')
    expect(deltaEOkCvd('#cc3333', '#33aa33', 'deutan')).toBeLessThan(normal / 2)
  })
})
