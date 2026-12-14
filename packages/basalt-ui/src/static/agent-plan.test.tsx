import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SitePlanCard } from './agent-plan'
import type { SitePlanStep } from './agent-plan'

const STEPS: SitePlanStep[] = [
  { label: 'Read the log', state: 'done', stateLabel: 'Done', note: 'exit 1 in lint' },
  { label: 'Edit the page', state: 'running', stateLabel: 'Running' },
  { label: 'Run the check', state: 'queued', stateLabel: 'Queued' },
  { label: 'Open the request', state: 'failed', stateLabel: 'Failed' },
]

const html = renderToStaticMarkup(
  <SitePlanCard title="Fix the check" status={{ label: 'Stopped', tone: 'bad' }} steps={STEPS} />,
)

const items = html.match(/<li[\s\S]*?<\/li>/g) ?? []

/** A mark without its color classes: what is left is its shape. */
const shapes = items.map((item) =>
  (
    /data-slot="site-plan-mark"[^>]*>([\s\S]*?)<\/span>(?:<span data-slot="site-plan-line"|<\/span><div)/.exec(
      item,
    )?.[1] ?? ''
  ).replaceAll(/\b(?:bg|text|border)-(?:good|bad|brand|border|card-face|muted-foreground)\b/g, ''),
)

describe('SitePlanCard', () => {
  test('one list item per step, carrying its state', () => {
    expect(items.map((item) => /data-state="(\w+)"/.exec(item)?.[1])).toEqual([
      'done',
      'running',
      'queued',
      'failed',
    ])
  })

  test('every mark has a shape of its own, the check for done alone', () => {
    expect(shapes.every((shape) => shape !== '')).toBe(true)
    expect(new Set(shapes).size).toBe(4)
    expect(shapes.map((shape) => shape.includes('M3.5 8.5l3 3 6-7'))).toEqual([
      true,
      false,
      false,
      false,
    ])
  })

  test('every state word and note is in the text', () => {
    for (const [at, step] of STEPS.entries()) {
      expect(items[at]).toContain(`<span class="sr-only">${step.stateLabel}</span>`)
    }
    expect(items[0]).toContain('exit 1 in lint')
  })

  test('the title is a heading, the status a chip in its tone', () => {
    expect(html).toContain('>Fix the check</h3>')
    expect(html).toContain('data-tone="bad"')
    expect(html).toContain('>Stopped</span>')
  })

  test('the line joins the marks and stops at the last one', () => {
    expect(items.map((item) => item.includes('site-plan-line'))).toEqual([true, true, true, false])
  })

  test('no script and no handler', () => {
    expect(html).not.toContain('<script')
    expect(html).not.toMatch(/\son[a-z]+=/i)
  })
})
