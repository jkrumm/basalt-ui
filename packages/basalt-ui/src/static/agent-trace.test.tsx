import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteTrace } from './index'
import type { SiteTraceSpan } from './index'

const RUN: readonly SiteTraceSpan[] = [
  {
    label: 'Agent',
    kind: 'agent',
    start: 0,
    duration: 20,
    children: [
      { label: 'Plan', kind: 'model', start: 0, duration: 5, detail: 'one call' },
      { label: 'Search', start: 5, duration: 3 },
      { label: 'Approval', kind: 'wait', start: 8, duration: 7 },
      { label: 'Run tests', start: 15, duration: 5, state: 'failed', detail: 'exit 1' },
    ],
  },
]

const html = (reveal?: boolean): string =>
  renderToStaticMarkup(
    <SiteTrace
      label="Run trace"
      unit="s"
      total={20}
      spans={RUN}
      {...(reveal !== undefined && { reveal })}
    />,
  )

const rows = (markup: string): string[] => markup.match(/<li [\s\S]*?<\/li>/g) ?? []

describe('SiteTrace', () => {
  test('a nested run renders a row per span, depth first and indented per depth', () => {
    const list = rows(html())
    expect(list).toHaveLength(5)
    expect(list.map((row) => /<span class="text-foreground">([^<]*)/.exec(row)?.[1])).toEqual([
      'Agent',
      'Plan',
      'Search',
      'Approval',
      'Run tests',
    ])
    expect(list.map((row) => /--indent:(\d+rem)/.exec(row)?.[1])).toEqual([
      '0rem',
      '1rem',
      '1rem',
      '1rem',
      '1rem',
    ])
  })

  test('each bar sits at its start and duration as a share of the total', () => {
    const places = rows(html()).map((row) => /--from:([^;"]+);--span:([^;"]+)/.exec(row)?.slice(1))
    expect(places).toEqual([
      ['0%', '100%'],
      ['0%', '25%'],
      ['25%', '15%'],
      ['40%', '35%'],
      ['75%', '25%'],
    ])
  })

  test('a kind colors its bar, none is a tool call, and a failed span takes the bad tone', () => {
    const bars = rows(html()).map((row) => /h-2 [^"]*(bg-[a-z-]+)/.exec(row)?.[1])
    expect(bars).toEqual(['bg-info', 'bg-brand', 'bg-muted-foreground', 'bg-border', 'bg-bad'])
  })

  test('the row text carries label, detail and duration, and the ruler ends at the total', () => {
    const markup = html()
    expect(markup).toContain('role="group" aria-label="Run trace"')
    expect(rows(markup)[4]).toContain('exit 1')
    expect(rows(markup)[4]).toContain('5 s')
    for (const tick of ['0 s', '5 s', '10 s', '15 s', '20 s']) expect(markup).toContain(tick)
  })

  test('reveal staggers every row, and only then', () => {
    expect(rows(html(true)).map((row) => /--i:(\d+)/.exec(row)?.[1])).toEqual([
      '0',
      '1',
      '2',
      '3',
      '4',
    ])
    expect(html()).not.toContain('--i:')
  })

  test('it ships no script and no handler', () => {
    expect(html(true)).not.toContain('<script')
    expect(html(true)).not.toMatch(/\son[a-z]+=/i)
  })
})
