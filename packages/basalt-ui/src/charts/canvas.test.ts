/** The canvas path's pure parts: when a chart takes it, and what `onCanvas` does to a mark's scene. */
import { describe, expect, test } from 'bun:test'
import type { ChartMarkRenderer, MarkScene, SceneNode } from '@tanstack/charts/types/core'
import type { ResolvedTokens } from '../core/resolved-tokens'
import { CANVAS_FROM, onCanvas, wantsCanvas } from './canvas'
import { dot } from './engine-marks'

describe('wantsCanvas', () => {
  test('auto takes the canvas past the threshold and keeps SVG at or under it', () => {
    expect(wantsCanvas('auto', CANVAS_FROM)).toBe(false)
    expect(wantsCanvas('auto', CANVAS_FROM + 1)).toBe(true)
  })

  test('a forced path wins whatever the count', () => {
    expect(wantsCanvas('svg', 1_000_000)).toBe(false)
    expect(wantsCanvas('canvas', 1)).toBe(true)
  })
})

describe('onCanvas', () => {
  const renderer = { kind: 'chart-layer-renderer', id: 'test-canvas' } as ChartMarkRenderer
  const resolved: string[] = []
  const tokens = {
    resolve: (paint: string | { light: string; dark: string }) => {
      const value = typeof paint === 'string' ? paint : paint.light
      resolved.push(value)
      return `resolved(${value})`
    },
  } as unknown as ResolvedTokens

  const scene: MarkScene<unknown, number, number> = {
    nodes: [
      {
        kind: 'group',
        key: 'g',
        style: { fill: 'var(--basalt-brand)' },
        children: [
          {
            kind: 'dot',
            key: 'd',
            x: 1,
            y: 2,
            radius: 3,
            style: { fill: 'none', stroke: 'var(--basalt-surface)' },
          },
        ],
      },
      { kind: 'dot', key: 'e', x: 4, y: 5, radius: 3, style: { fill: 'url(#ramp)' } },
    ],
    points: [],
  } as unknown as MarkScene<unknown, number, number>
  const mark = {
    initialize: () => ({ render: () => scene }),
  } as unknown as ReturnType<typeof dot>

  test('every top-level node takes the renderer and every paint is resolved, keywords and gradients kept', () => {
    const out = onCanvas(mark, { renderer, tokens })
    const initialized = out.initialize({} as Parameters<typeof out.initialize>[0])
    const nodes = initialized.render({} as Parameters<typeof initialized.render>[0])
      .nodes as SceneNode[]
    expect(nodes.map((n) => n.renderer)).toEqual([renderer, renderer])
    const group = nodes[0] as Extract<SceneNode, { kind: 'group' }>
    expect(group.style?.fill).toBe('resolved(var(--basalt-brand))')
    const child = group.children[0] as SceneNode
    expect(child.style?.fill).toBe('none')
    expect(child.style?.stroke).toBe('resolved(var(--basalt-surface))')
    expect(nodes[1]?.style?.fill).toBe('url(#ramp)')
    expect(resolved).toEqual(['var(--basalt-brand)', 'var(--basalt-surface)'])
  })

  test('the mark keeps its points: hover and focus read it as before', () => {
    const out = onCanvas(mark, { renderer, tokens })
    const initialized = out.initialize({} as Parameters<typeof out.initialize>[0])
    expect(initialized.render({} as Parameters<typeof initialized.render>[0]).points).toBe(
      scene.points,
    )
  })
})
