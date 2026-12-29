/** The order graph's model and geometry: reduction, the deciding chain, lines clear of every box. */
import { describe, expect, test } from 'bun:test'
import { decidingChain, edgeKey, orderModel, orderPlace } from './order-layout'
import type { OrderInput } from './order-layout'

const n = (id: string, waitsOn: string[] = [], weight?: number): OrderInput => ({
  id,
  waitsOn,
  weight,
})

// a > b > c > d, with a > c and a > d already said by that path; e is alone.
const PLAN = [n('a'), n('b', ['a']), n('c', ['b', 'a']), n('d', ['c', 'a', 'ghost']), n('e')]

describe('orderModel', () => {
  const model = orderModel(PLAN, decidingChain(PLAN))

  test('a wait another path says is left out, an unknown blocker too', () => {
    expect([...model.up]).toEqual([
      ['a', []],
      ['b', ['a']],
      ['c', ['b']],
      ['d', ['c']],
      ['e', []],
    ])
    expect(model.alone).toEqual(['e'])
    expect(model.depth.get('d')).toBe(3)
  })

  test('the deciding chain is the longest by weight', () => {
    expect([...model.chain]).toEqual(['a', 'b', 'c', 'd'])
    const forked = [n('a'), n('b', ['a'], 1), n('c', ['a'], 9)]
    expect(decidingChain(forked)).toEqual(['a', 'c'])
  })

  test('a named chain is drawn, and a cycle loses an edge outside it', () => {
    const looped = [n('a', ['b']), n('b', ['a'])]
    const named = orderModel(looped, ['a', 'b'])
    expect([...named.chainEdges]).toEqual([edgeKey('a', 'b')])
    expect(named.up.get('a')).toEqual([])
  })
})

describe('orderPlace', () => {
  // d waits on a two columns back besides its chain: that line takes a slot between the boxes.
  const inputs = [n('a'), n('b', ['a']), n('c', ['b']), n('x', ['a']), n('d', ['c', 'x'])]
  const model = orderModel(inputs, decidingChain(inputs))
  const sizes = new Map(model.order.map((id) => [id, { height: 60, lineEnd: 90 }]))
  const geometry = orderPlace(model, sizes, 240, 190)

  test('boxes of a column never overlap', () => {
    const at = [...geometry.nodes]
    for (const [i, [a, p]] of at.entries()) {
      for (const [b, q] of at.slice(i + 1)) {
        expect({ a, b, clear: p.x !== q.x || Math.abs(p.y - q.y) >= 60 }).toEqual({
          a,
          b,
          clear: true,
        })
      }
    }
  })

  test('a line crosses a column only between its boxes, and bends only in a gap', () => {
    for (const edge of geometry.edges) {
      for (const segment of edge.segments.slice(1)) {
        for (const [id, box] of geometry.nodes) {
          const left = Math.min(segment.from.x, segment.to.x)
          const right = Math.max(segment.from.x, segment.to.x)
          if (right <= box.x || left >= box.x + 190) continue
          const inside = segment.to.y > box.y && segment.to.y < box.y + 60
          expect({ edge: edgeKey(edge.from, edge.to), id, inside }).toEqual({
            edge: edgeKey(edge.from, edge.to),
            id,
            inside: false,
          })
        }
      }
    }
  })
})

test('a chain that comes back to a node keeps its later leg bold', () => {
  const inputs = [
    { id: 'x', waitsOn: ['b'] },
    { id: 'b', waitsOn: ['x'] },
    { id: 'd', waitsOn: ['x'] },
  ]
  expect(orderModel(inputs, ['x', 'b', 'x', 'd']).chainEdges.has(edgeKey('x', 'd'))).toBe(true)
})
