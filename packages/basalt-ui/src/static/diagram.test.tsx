import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { factory } from '../../docs/examples/factory-diagram'
import { diagram } from '../cli/diagram'
import { DIAGRAM_TYPE, textWidth } from './diagram-type'
import { checkDiagram, diagramFrame, diagramRoute } from './diagram-model'
import type { DiagramStory } from './diagram-model'

const small: DiagramStory = {
  id: 'small',
  title: 'Small',
  height: 200,
  nodes: { a: { label: 'A' }, b: { label: 'B' }, c: { label: 'C' } },
  scenes: [
    { title: '1', text: '', at: { a: [0, 0, 100, 40], b: [200, 0, 100, 40] }, edges: ['a>b'] },
    { title: '2', text: '', at: { a: [100, 100, 100, 40], c: [0, 0, 100, 40] }, lit: ['c'] },
  ],
}
const node = (progress: number, id: string) =>
  diagramFrame(small, progress).nodes.find((n) => n.id === id)

const scratch = mkdtempSync(join(tmpdir(), 'diagram-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

describe('a diagram between two scenes', () => {
  test('a node in two scenes is halfway at the middle and rests for the first and last quarter', () => {
    expect(node(0.5, 'a')?.box).toEqual([50, 50, 100, 40])
    for (const at of [0, 0.25]) expect(node(at, 'a')?.box).toEqual([0, 0, 100, 40])
    for (const at of [0.75, 1]) expect(node(at, 'a')?.box).toEqual([100, 100, 100, 40])
  })

  test('an old node is gone before a new one appears', () => {
    for (let at = 0; at <= 1; at += 0.01) {
      expect(Math.min(node(at, 'b')?.opacity ?? 0, node(at, 'c')?.opacity ?? 0)).toBe(0)
    }
    expect(node(0.5, 'b')?.opacity).toBe(0)
    expect(node(0.5, 'c')?.opacity).toBe(0)
    expect(node(1, 'c')?.opacity).toBe(1)
  })

  test('a scene about some nodes dims the others, and the arrow leaves with its scene', () => {
    expect(node(1, 'a')?.opacity).toBeLessThan(0.5)
    expect(diagramFrame(small, 1).edges[0]?.opacity).toBe(0)
  })

  test('boxes that face each other are joined by a straight line', () => {
    expect(diagramRoute([0, 0, 100, 40], [200, 0, 100, 40])).toEqual([
      100, 20, 148.5, 20, 148.5, 20, 197, 20,
    ])
  })

  test('a wrong spec is refused with the scene and the node', () => {
    const [first] = small.scenes
    if (!first) throw new Error('no scene')
    const broken = (scene: Partial<typeof first>): DiagramStory => ({
      ...small,
      scenes: [first, { ...first, ...scene }],
    })
    expect(() => checkDiagram(broken({ at: { x: [0, 0, 10, 10] } }))).toThrow('scene 2: no node x')
    expect(() => checkDiagram(broken({ edges: ['a>x'] }))).toThrow('scene 2: no node x')
    expect(() => checkDiagram(broken({ at: { a: [400, 0, 100, 40] }, edges: [] }))).toThrow(
      'scene 2: a leaves the canvas',
    )
  })
})

describe('basalt-ui diagram', () => {
  const example = join(import.meta.dirname, '../../docs/examples/factory-diagram.ts')

  test('writes files that --check accepts, and refuses a changed one', async () => {
    expect(await diagram([example, '--out', 'out'], scratch)).toBe(0)
    expect(readdirSync(join(scratch, 'out'))).toHaveLength(factory.scenes.length * 2)
    const light = readFileSync(join(scratch, 'out', 'factory-1.light.svg'), 'utf8')
    const dark = readFileSync(join(scratch, 'out', 'factory-1.dark.svg'), 'utf8')
    expect(light).not.toBe(dark)
    expect(light).not.toMatch(/var\(|color-mix|animation|data-k/)
    expect(await diagram([example, '--out', 'out', '--check'], scratch)).toBe(0)
    writeFileSync(join(scratch, 'out', 'factory-1.dark.svg'), light)
    expect(await diagram([example, '--out', 'out', '--check'], scratch)).toBe(1)
  })
})

/** The picture of the agent workflows README: a caller, an agent, and a workflow inside a host zone. */
const picture = (caller: number, agent: number): DiagramStory => ({
  id: 'picture',
  title: 'Picture',
  height: 300,
  nodes: {
    caller: { label: 'Claude Code, chat, cron' },
    agw: { label: 'agw' },
    host: { label: 'host', tone: 'zone' },
    workflow: { label: 'workflow' },
  },
  scenes: [
    {
      title: 'Picture',
      text: '',
      at: {
        caller: [220, 20, caller, 56],
        agw: [agent, 20, 50, 40],
        host: [14, 110, 452, 170],
        workflow: [14, 160, 120, 50],
      },
      edges: ['agw>workflow'],
    },
  ],
})

describe('the fit of text and arrows', () => {
  test('a label wider than its box is refused with the width the box needs', () => {
    expect(textWidth('Claude Code, chat, cron', DIAGRAM_TYPE.label)).toBeGreaterThan(170)
    expect(() => checkDiagram(picture(140, 100))).toThrow(
      'diagram picture, scene 1: the label of caller (Claude Code, chat, cron) needs a 188 px box, it is 140 px wide',
    )
  })

  test('an arrow through the text of a zone is refused, and an arrow clear of it passes', () => {
    expect(() => checkDiagram(picture(190, 14))).toThrow(
      'diagram picture, scene 1: the arrow agw>workflow runs through the text of host',
    )
    expect(() => checkDiagram(picture(190, 100))).not.toThrow()
  })
})
