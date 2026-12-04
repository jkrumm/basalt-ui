import { describe, expect, it } from 'bun:test'

import { lacksUpstreamId, styleReasonLines, upstreamIds } from './upstream'

describe('a reason that blames basalt-ui', () => {
  it.each([
    'no Page or PageBar to name it; filed upstream as a standalone bar title',
    'reported upstream',
    'an upstream gap',
    'basalt lacks a bare title',
    'basalt-ui has no seam for a bespoke surface',
    "basalt-ui's PageBar title ends in an ellipsis",
    "an attribute that basalt-ui's tokens do not carry",
    'no basalt-ui shadow token is a frame',
    'English-only words; basalt-ui issue_4457',
    'until basalt-ui ships a standalone title',
  ])('needs an id: %s', (reason) => {
    expect(lacksUpstreamId(reason)).toBe(true)
    expect(lacksUpstreamId(`${reason}; upstream:4586`)).toBe(false)
    expect(lacksUpstreamId(`${reason}; upstream:issue_4586`)).toBe(false)
  })

  it.each([
    'canvas draws raw pixels',
    'plain room until v9-room-shell replaces this screen; no basalt-ui gap',
    'a photo overlay draws its own dim',
    'basalt-ui draws this elsewhere and the print sheet differs',
    'the library fixed it upstream already',
  ])('is left alone: %s', (reason) => {
    expect(lacksUpstreamId(reason)).toBe(false)
  })

  it('reads every id a text names', () => {
    expect(
      upstreamIds('upstream:4586 and upstream:issue_4625, not upstream: 1 or upstream:issue_123x'),
    ).toEqual([4586, 4625])
  })

  it('finds a stylesheet waiver without an id, by line', () => {
    const css = [
      '.a {}',
      '/* stylelint-disable-next-line color-no-hex -- filed upstream */',
      '/* stylelint-disable-next-line color-no-hex -- filed upstream, upstream:4586 */',
      '/* stylelint-disable-next-line color-no-hex -- an authored felt color */',
    ].join('\n')
    expect(styleReasonLines(css)).toEqual([2])
  })
})
