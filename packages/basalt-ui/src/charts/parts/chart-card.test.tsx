/**
 * `ChartCard`: the phase matrix (the slot runs in ready and stale only), the Suspense arm, the
 * figure, footer, controls and menu anatomy, the height classes, a throwing slot, and the closure
 * that keeps Base UI out of `./charts`. Real geometry (equal heights, the 2x slot) is
 * `tests/browser/charts-card.browser.test.ts`.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { BoxSlot } from '../../core/ports'
import type { HeadControls } from '../../core/phase'
import { IntlScope } from '../../core/provider-props'
import { ChartPlaceholder } from '../state'
import { useInChartCard } from '../card-context'
import type { ChartCardProps } from '../contract'
import { ChartCard } from './chart-card'

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

async function mount(node: React.ReactNode): Promise<HTMLElement> {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () => {
    root?.render(node)
  })
  return el
}

const html = (node: React.ReactNode): HTMLElement => {
  const el = document.createElement('div')
  el.innerHTML = renderToString(node)
  return el
}

const phases: readonly [string, Pick<ChartCardProps, 'phase' | 'empty'>][] = [
  ['ready', { phase: 'ready' }],
  ['loading', { phase: 'loading' }],
  ['stale', { phase: 'stale' }],
  ['error', { phase: { tag: 'error' } }],
  ['empty', { empty: { cause: 'No requests yet' } }],
]

function counted(): { slot: BoxSlot; calls: () => number; boxes: () => unknown[] } {
  const seen: unknown[] = []
  return {
    slot: (box) => {
      seen.push(box)
      return <svg data-testid="plot" />
    },
    calls: () => seen.length,
    boxes: () => seen,
  }
}

describe('title', () => {
  test('is the heading of the card: a level-3 heading named by the title', () => {
    const el = html(<ChartCard title="Requests" chart={() => null} />)
    const heading = el.querySelector('h3')
    expect(heading?.textContent).toBe('Requests')
    expect(el.querySelector('[data-slot="card-band"] h3')).toBe(heading)
  })

  test('a loading card keeps its heading', () => {
    const el = html(<ChartCard title="Requests" chart={() => null} phase="loading" />)
    expect(el.querySelector('h3')?.textContent).toBe('Requests')
  })
})

describe('phase matrix', () => {
  for (const [name, input] of phases) {
    test(`${name}: data-phase prints it, the slot runs only in ready and stale`, () => {
      const c = counted()
      const el = html(<ChartCard title="Requests" chart={c.slot} {...input} />)
      expect(el.querySelector('[data-slot="chart-box"]')?.getAttribute('data-phase')).toBe(name)
      expect(el.querySelector('[data-slot="card"]')?.getAttribute('data-phase')).toBe(name)
      expect(c.calls()).toBe(name === 'ready' || name === 'stale' ? 1 : 0)
    })
  }

  test('the box carries the same height class in every phase', () => {
    const classes = phases.map(([, input]) => {
      const el = html(<ChartCard title="R" chart={() => null} {...input} />)
      return el
        .querySelector('[data-slot="chart-box"]')
        ?.className.split(' ')
        .filter((c) => c.startsWith('h-') || c.startsWith('min-h-') || c === 'flex-1')
    })
    expect(new Set(classes.map((c) => c?.join(' '))).size).toBe(1)
  })

  test('the slot is handed a fill box and its phase', () => {
    const ready = counted()
    html(<ChartCard title="R" chart={ready.slot} />)
    expect(ready.boxes()).toEqual([{ height: 'fill', phase: 'ready' }])
    const stale = counted()
    html(<ChartCard title="R" chart={stale.slot} phase="stale" />)
    expect(stale.boxes()).toEqual([{ height: 'fill', phase: 'stale' }])
  })

  test('empty wins over ready, and loading over empty', () => {
    const c = counted()
    const empty = { cause: 'Nothing' }
    expect(html(<ChartCard title="R" chart={c.slot} empty={empty} />).textContent).toContain(
      'Nothing',
    )
    const el = html(<ChartCard title="R" chart={c.slot} empty={empty} phase="loading" />)
    expect(el.querySelector('[data-slot="chart-box"]')?.getAttribute('data-phase')).toBe('loading')
    expect(c.calls()).toBe(0)
  })

  describe('empty with a query phase', () => {
    const empty = { cause: 'No ticket matches' }
    const query = (data: unknown) => ({
      isPending: false,
      isError: false,
      error: null,
      data,
    })

    test('rows draw the chart although `empty` is passed unconditionally', () => {
      const c = counted()
      const el = html(<ChartCard title="R" chart={c.slot} phase={query([1])} empty={empty} />)
      expect(el.querySelector('[data-slot="card"]')?.getAttribute('data-phase')).toBe('ready')
      expect(c.calls()).toBe(1)
    })

    test('an empty array draws the empty state', () => {
      const c = counted()
      const el = html(<ChartCard title="R" chart={c.slot} phase={query([])} empty={empty} />)
      expect(el.querySelector('[data-slot="card"]')?.getAttribute('data-phase')).toBe('empty')
      expect(el.textContent).toContain('No ticket matches')
      expect(c.calls()).toBe(0)
    })

    test('an object result draws the chart although `empty` has no `when`', () => {
      const warn = spyOn(console, 'warn').mockImplementation(() => {})
      try {
        const c = counted()
        const el = html(
          <ChartCard title="R" chart={c.slot} phase={query({ runs: [1] })} empty={empty} />,
        )
        expect(el.querySelector('[data-slot="card"]')?.getAttribute('data-phase')).toBe('ready')
        expect(c.calls()).toBe(1)
        expect(warn.mock.calls[0]?.[0]).toContain('ChartCard')
      } finally {
        warn.mockRestore()
      }
    })

    test('a Phase string keeps the plain rule', () => {
      const el = html(<ChartCard title="R" chart={() => null} phase="ready" empty={empty} />)
      expect(el.querySelector('[data-slot="card"]')?.getAttribute('data-phase')).toBe('empty')
    })
  })

  test('a refetch error keeps the chart and says it is old', () => {
    const query = { isPending: false, isError: true, isRefetchError: true, error: new Error('x') }
    const c = counted()
    const el = html(<ChartCard title="R" chart={c.slot} phase={query} />)
    expect(c.calls()).toBe(1)
    expect(el.querySelector('output')?.textContent).toBe('Could not refresh. Showing earlier data.')
  })

  test('Retry reads the provider message common.retry, in the card arm and in the placeholder', () => {
    const retry = (): void => {}
    const messages = { 'common.retry': 'Erneut versuchen' }
    const card = html(
      <IntlScope messages={messages}>
        <ChartCard title="R" chart={() => null} phase={{ tag: 'error', retry }} />
      </IntlScope>,
    )
    expect(card.querySelector('[role="alert"] button')?.textContent).toBe('Erneut versuchen')
    const placeholder = html(
      <IntlScope messages={messages}>
        <ChartPlaceholder state={{ error: new Error('x') }} onRetry={retry} />
      </IntlScope>,
    )
    expect(placeholder.querySelector('[role="alert"] button')?.textContent).toBe('Erneut versuchen')
  })

  test('the error arm offers Retry and a 403 offers none', () => {
    const retry = (): void => {}
    const withRetry = html(
      <ChartCard title="R" chart={() => null} phase={{ tag: 'error', retry }} />,
    )
    expect(withRetry.querySelector('[role="alert"] button')?.textContent).toBe('Retry')
    const forbidden = html(
      <ChartCard title="R" chart={() => null} phase={{ tag: 'error', kind: 'forbidden', retry }} />,
    )
    expect(forbidden.querySelector('[role="alert"] button')).toBeNull()
    expect(forbidden.textContent).toContain('You do not have access to this.')
  })

  test('the filtered empty state offers Clear filters', () => {
    const el = html(
      <ChartCard
        title="R"
        chart={() => null}
        empty={{ cause: 'No results', filtered: { reset: () => {} } }}
      />,
    )
    expect(el.querySelector('button')?.textContent).toBe('Clear filters')
  })
})

describe('Suspense arm', () => {
  test('loading with no chart and no title draws the frame, a title bar and the skeleton', () => {
    const el = html(
      <ChartCard phase="loading" figure={{ value: null }} footer={[{ label: 'a', value: 1 }]} />,
    )
    expect(el.querySelector('[data-slot="chart-box"]')?.getAttribute('data-phase')).toBe('loading')
    expect(el.querySelector('[data-slot="chart-skeleton"]')).not.toBeNull()
    expect(el.querySelector('[data-slot="chart-figure"] [aria-hidden]')).not.toBeNull()
    expect(el.querySelector('[data-slot="chart-footer"]')).not.toBeNull()
  })

  test('it is the same box as the ready card', () => {
    const boxClass = (node: React.ReactNode): string | undefined =>
      html(node).querySelector('[data-slot="chart-box"]')?.className
    expect(boxClass(<ChartCard phase="loading" />)).toBe(
      boxClass(<ChartCard title="R" chart={() => null} />),
    )
  })
})

describe('anatomy', () => {
  const controls: HeadControls = {
    kind: 'controls-slot',
    count: 1,
    render: () => <button>Range</button>,
  }

  test('figure: value, unit, delta, period and status on one row', () => {
    const el = html(
      <ChartCard
        title="Requests"
        chart={() => null}
        figure={{
          value: 12840,
          unit: 'req',
          delta: { value: '+8%', polarity: 'up-good' },
          period: 'vs prior',
          status: { tone: 'good', label: 'On target' },
        }}
      />,
    )
    const row = el.querySelector('[data-slot="chart-figure"]')
    expect(row?.textContent).toContain('12,840req')
    expect(row?.querySelector('[data-slot="delta-badge"]')?.getAttribute('data-tone')).toBe('good')
    expect(row?.textContent).toContain('vs prior')
    expect(row?.querySelector('[data-slot="chart-status"]')?.textContent).toBe('On target')
  })

  test('a null or non-finite figure is a dash, never NaN or zero', () => {
    for (const value of [null, Number.NaN, Number.POSITIVE_INFINITY]) {
      const el = html(<ChartCard title="R" chart={() => null} figure={{ value }} />)
      expect(el.querySelector('[data-slot="chart-figure"]')?.textContent).toBe('–')
    }
  })

  test('a failed card holds its figure row at the ready height with no dash, and dashes the footer', () => {
    const props = {
      title: 'R',
      chart: () => null,
      figure: { value: 14, unit: 'Issues', delta: { value: '+8%', polarity: 'up-good' as const } },
      footer: [{ label: 'Fewest done', value: 'Cinder' }] as [{ label: string; value: string }],
    }
    const ready = html(<ChartCard {...props} />)
    const failed = html(<ChartCard {...props} phase={{ tag: 'error' }} />)
    const row = failed.querySelector('[data-slot="chart-figure"]')
    expect(row?.textContent).toBe('')
    expect(row?.className).toBe(ready.querySelector('[data-slot="chart-figure"]')?.className)
    expect(failed.querySelector('[data-slot="delta-badge"]')).toBeNull()
    expect(failed.querySelector('[data-slot="chart-footer"] dd')?.textContent).toBe('–')
    expect(ready.querySelector('[data-slot="chart-footer"] dd')?.textContent).toBe('Cinder')
  })

  test('a loading card shows a placeholder for each footer value, never a stale fact', () => {
    const footer = [
      { label: 'Best', value: 'Cinder' },
      { label: 'Total', value: 1234 },
    ] as [{ label: string; value: string }, { label: string; value: number }]
    const loading = html(<ChartCard title="R" chart={() => null} footer={footer} phase="loading" />)
    const values = [...loading.querySelectorAll('[data-slot="chart-footer"] dd')]
    expect(values).toHaveLength(2)
    for (const dd of values) {
      expect(dd.textContent).toBe('')
      expect(dd.getAttribute('data-state')).toBe('loading')
    }
    expect(loading.querySelector('[data-slot="chart-footer"]')?.textContent).toContain('Best')
    expect(loading.querySelector('[data-slot="chart-footer"]')?.textContent).not.toContain('Cinder')
    const fallback = html(<ChartCard footer={footer} phase="loading" />)
    expect(fallback.querySelector('[data-slot="chart-footer"]')?.textContent).not.toContain('1,234')
  })

  test('a failed card names its title in the default error text', () => {
    const named = html(<ChartCard title="Revenue" chart={() => null} phase={{ tag: 'error' }} />)
    expect(named.querySelector('[role="alert"] p')?.textContent).toBe('Could not load “Revenue”.')
    const question = html(<ChartCard title="Why?" chart={() => null} phase={{ tag: 'error' }} />)
    expect(question.querySelector('[role="alert"] p')?.textContent).toBe('Could not load “Why?”')
    const kpi = html(<ChartCard title="MRR" chart={() => null} phase={{ tag: 'error' }} />)
    expect(kpi.querySelector('[role="alert"] p')?.textContent).toBe('Could not load “MRR”.')
    const bare = html(<ChartCard title=" " chart={() => null} phase={{ tag: 'error' }} />)
    expect(bare.querySelector('[role="alert"] p')?.textContent).toBe(
      'Could not load this. The request failed.',
    )
    const denied = html(
      <ChartCard title="Revenue" chart={() => null} phase={{ tag: 'error', kind: 'forbidden' }} />,
    )
    expect(denied.querySelector('[role="alert"] p')?.textContent).toBe(
      'You do not have access to this.',
    )
  })

  test('no figure, no figure row', () => {
    expect(
      html(<ChartCard title="R" chart={() => null} />).querySelector('[data-slot="chart-figure"]'),
    ).toBeNull()
  })

  test('footer caps at two facts and drops null', () => {
    const el = html(
      <ChartCard title="R" chart={() => null} footer={[null, { label: 'Peak', value: 1200 }]} />,
    )
    const dt = [...el.querySelectorAll('[data-slot="chart-footer"] dt')].map((d) => d.textContent)
    expect(dt).toEqual(['Peak'])
    expect(el.querySelector('[data-slot="chart-footer"] dd')?.textContent).toBe('1,200')
    expect(
      html(<ChartCard title="R" chart={() => null} footer={[null]} />).querySelector(
        '[data-slot="chart-footer"]',
      ),
    ).toBeNull()
  })

  test('the card title is one text node: the info panel draws its own from an attribute', () => {
    const el = html(<ChartCard title="Requests" info="Requests served." chart={() => null} />)
    const matches = [...el.querySelectorAll('*')].filter(
      (node) => node.children.length === 0 && node.textContent === 'Requests',
    )
    expect(matches).toHaveLength(1)
    expect(el.querySelector('[data-info-panel]')?.getAttribute('data-title')).toBe('Requests')
  })

  test('header: title, subtitle, info glyph, controls once, menu slot', () => {
    const el = html(
      <ChartCard
        title="Requests"
        subtitle="last 30 days"
        info="Requests served."
        controls={controls}
        menu={[
          { id: 'more', label: 'More', run: () => undefined },
          { id: 'less', label: 'Less', run: () => undefined },
        ]}
        chart={() => null}
      />,
    )
    expect(el.querySelector('[data-slot="card-band"] h3')?.textContent).toBe('Requests')
    expect(el.textContent).toContain('last 30 days')
    expect(el.querySelector('[data-slot="info-hint"]')?.getAttribute('aria-label')).toBe(
      'What Requests means',
    )
    expect(el.querySelectorAll('[data-slot="chart-controls"] button')).toHaveLength(1)
    expect(
      el
        .querySelector('[data-slot="chart-menu"] [data-slot="stat-menu"]')
        ?.getAttribute('aria-label'),
    ).toBe('Actions for Requests')
  })

  test('the card has no Base UI polymorphism: a plain div with the card surface', () => {
    const card = html(<ChartCard title="R" chart={() => null} />).querySelector(
      '[data-slot="card"]',
    )
    expect(card?.tagName).toBe('DIV')
    expect(card?.getAttribute('data-surface')).toBe('card')
  })
})

describe('height', () => {
  const boxOf = (height: 'auto' | 'short' | 'fill' | undefined): string | undefined =>
    html(
      <ChartCard title="R" chart={() => null} {...(height !== undefined && { height })} />,
    ).querySelector('[data-slot="chart-box"]')?.className

  test('auto and short state a height in CSS, fill takes the remainder', () => {
    expect(boxOf(undefined)).toContain('h-[clamp(12rem,50cqw,26.25rem)]')
    expect(boxOf('auto')).toBe(boxOf(undefined))
    expect(boxOf('short')).toContain('h-40')
    expect(boxOf('fill')).toContain('flex-1')
    expect(boxOf('fill')?.split(' ')).not.toContain('h-40')
  })

  test('the card is a container that takes its grid cell, whatever its height', () => {
    const root = (h: 'auto' | 'fill'): string =>
      html(<ChartCard title="R" chart={() => null} height={h} />).querySelector(
        '[data-slot="chart-card"]',
      )?.className ?? ''
    expect(root('auto')).toContain('@container')
    expect(root('auto')).toContain('h-full')
    expect(root('fill')).toContain('h-full')
  })
})

describe('a throwing slot', () => {
  test('lands in the error arm, the card stays, Retry runs the slot again', async () => {
    let fail = true
    const original = console.error
    console.error = () => {}
    try {
      const el = await mount(
        <ChartCard
          title="Requests"
          chart={() => {
            if (fail) throw new Error('boom')
            return <svg data-testid="plot" />
          }}
        />,
      )
      expect(el.querySelector('[role="alert"]')).not.toBeNull()
      expect(el.querySelector('[data-slot="card-band"]')?.textContent).toContain('Requests')
      fail = false
      await act(async () => {
        el.querySelector<HTMLButtonElement>('[role="alert"] button')?.click()
      })
      expect(el.querySelector('[data-testid="plot"]')).not.toBeNull()
    } finally {
      console.error = original
    }
  })
})

describe('the expanded chart', () => {
  const dialogOf = (el: HTMLElement) =>
    el.querySelector<HTMLDialogElement>('[data-slot="chart-expand-dialog"]')!
  const open = (el: HTMLElement) =>
    act(async () => el.querySelector<HTMLButtonElement>('[data-slot="chart-expand"]')?.click())

  test('a slot that throws only there lands in the dialog, Retry runs it again, the card keeps its chart', async () => {
    let calls = 0
    let fail = true
    const original = console.error
    console.error = () => {}
    try {
      const el = await mount(
        <ChartCard
          title="Requests"
          expand
          chart={() => {
            calls += 1
            if (calls > 1 && fail) throw new Error('boom')
            return <svg data-testid="plot" />
          }}
        />,
      )
      expect(calls).toBe(1)
      await open(el)
      expect(dialogOf(el).querySelector('[role="alert"]')?.textContent).toContain('Requests')
      expect(el.querySelector('[data-slot="chart-box"] [role="alert"]')).toBeNull()
      fail = false
      await act(async () =>
        dialogOf(el).querySelector<HTMLButtonElement>('[role="alert"] button')?.click(),
      )
      expect(dialogOf(el).querySelector('[data-testid="plot"]')).not.toBeNull()
    } finally {
      console.error = original
    }
  })

  test('a slot that calls a hook draws in the dialog, only while it is open', async () => {
    const original = console.error
    const said: unknown[] = []
    console.error = (...args: unknown[]) => said.push(args[0])
    try {
      const el = await mount(
        <ChartCard
          title="Requests"
          expand
          chart={() => {
            const [name] = useState('plot')
            return <svg data-testid={name} />
          }}
        />,
      )
      const plot = () => dialogOf(el).querySelector('[data-testid="plot"]')
      expect(plot()).toBeNull()
      await open(el)
      expect(plot()).not.toBeNull()
      await act(async () => {
        dialogOf(el).dispatchEvent(new Event('close'))
      })
      expect(plot()).toBeNull()
      expect(said).toEqual([])
    } finally {
      console.error = original
    }
  })
})

describe('chart context', () => {
  test('a chart inside the card knows it', () => {
    function Probe(): React.ReactNode {
      return <i data-in-card={String(useInChartCard())} />
    }
    const inside = html(<ChartCard title="R" chart={() => <Probe />} />)
    expect(inside.querySelector('i')?.getAttribute('data-in-card')).toBe('true')
    expect(
      html(<Probe />)
        .querySelector('i')
        ?.getAttribute('data-in-card'),
    ).toBe('false')
  })
})

describe('closure', () => {
  /** Every package a module reaches through its relative imports (a source walk, like `check-dist-layering`). */
  function bareImports(entry: string): Set<string> {
    const bare = new Set<string>()
    const seen = new Set<string>()
    const walk = (file: string): void => {
      if (seen.has(file)) return
      seen.add(file)
      const src = readFileSync(file, 'utf8')
      for (const [, spec] of src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
        if (spec === undefined) continue
        if (!spec.startsWith('.')) {
          bare.add(spec)
          continue
        }
        const target = resolve(dirname(file), spec)
        for (const candidate of [`${target}.tsx`, `${target}.ts`, join(target, 'index.ts')]) {
          try {
            readFileSync(candidate)
            walk(candidate)
            break
          } catch {}
        }
      }
    }
    walk(entry)
    return bare
  }

  test('ChartCard reaches no @base-ui/react', () => {
    const bare = [...bareImports(join(import.meta.dirname, 'chart-card.tsx'))]
    expect(bare.filter((s) => s.startsWith('@base-ui/') || s.startsWith('@visx/'))).toEqual([])
  })
})

describe('the ready frame declares the slots a loading, empty or failed frame holds', () => {
  const ready = {
    title: 'R',
    chart: () => null,
    figure: {
      value: 14,
      period: 'vs prior',
      status: { tone: 'good' as const, label: 'On target' },
    },
    footer: [{ label: 'Platform', value: '$9' }] as [{ label: string; value: string }],
  }

  test('an empty or failed card with a figure draws a blank row, not a dash', () => {
    for (const phase of [{ tag: 'error' as const }, 'ready' as const]) {
      const el = html(
        <ChartCard {...ready} phase={phase} empty={phase === 'ready' ? { cause: 'None' } : null} />,
      )
      expect(el.querySelector('[data-slot="chart-figure"]')?.textContent ?? '').not.toContain('–')
    }
  })

  test('a card that was ready keeps its footer row and figure row when it loads without them', async () => {
    const root = document.createElement('div')
    document.body.append(root)
    const view = createRoot(root)
    await act(async () => view.render(<ChartCard {...ready} />))
    const readyHeight = root.querySelector('[data-slot="chart-footer"]')?.className
    await act(async () => view.render(<ChartCard title="R" chart={() => null} phase="loading" />))
    expect(root.querySelector('[data-slot="chart-footer"]')?.className).toBe(readyHeight)
    expect(root.querySelector('[data-slot="chart-footer"]')?.textContent).toContain('Platform')
    expect(root.querySelector('[data-slot="chart-figure"]')).not.toBeNull()
    await act(async () =>
      view.render(<ChartCard title="R" chart={() => null} phase={{ tag: 'error' }} />),
    )
    expect(root.querySelector('[data-slot="chart-footer"]')).not.toBeNull()
    expect(root.querySelector('[data-slot="chart-figure"]')?.textContent).toBe('')
    act(() => view.unmount())
    root.remove()
  })

  test('a loading or failed frame holds the period text it will wrap, unread', async () => {
    const root = document.createElement('div')
    document.body.append(root)
    const view = createRoot(root)
    const hold = (): HTMLElement | null =>
      root.querySelector<HTMLElement>('[data-slot="chart-period-hold"]')
    await act(async () => view.render(<ChartCard {...ready} />))
    expect(hold()).toBeNull()
    await act(async () => view.render(<ChartCard title="R" chart={() => null} phase="loading" />))
    expect(hold()?.getAttribute('data-hold')).toBe('vs prior')
    expect(hold()?.className).toContain('animate-pulse')
    expect(root.querySelector('[data-slot="chart-figure"]')?.textContent).toBe('')
    await act(async () =>
      view.render(<ChartCard title="R" chart={() => null} phase={{ tag: 'error' }} />),
    )
    expect(hold()?.getAttribute('data-hold')).toBe('vs prior')
    expect(hold()?.className).toContain('invisible')
    act(() => view.unmount())
    root.remove()
  })

  test('a card that mounts in loading holds the period its page declares', () => {
    const el = html(
      <ChartCard
        title="R"
        chart={() => null}
        phase="loading"
        figure={{ value: null, period: 'tagged, $12,400 of $30,100 spent' }}
      />,
    )
    expect(el.querySelector('[data-slot="chart-period-hold"]')?.getAttribute('data-hold')).toBe(
      'tagged, $12,400 of $30,100 spent',
    )
  })

  test('a card that mounts in loading with a figure and no period holds one period line', () => {
    const el = html(
      <ChartCard title="R" chart={() => null} phase="loading" figure={{ value: null }} />,
    )
    const line = el.querySelector('[data-slot="chart-readout"][aria-hidden="true"]')
    expect(line?.className.split(' ')).toContain('h-4')
    expect(line?.firstElementChild?.className).toContain('@max-regular:block')
    expect(el.querySelector('[data-slot="chart-period-hold"]')).toBeNull()
  })

  test('a card that was ready without a period holds none, and one that had a period keeps it', async () => {
    const root = document.createElement('div')
    document.body.append(root)
    const view = createRoot(root)
    const lines = (): number =>
      root.querySelectorAll('[data-slot="chart-figure"] > :is(div, span)[aria-hidden="true"]')
        .length
    await act(async () =>
      view.render(<ChartCard title="R" chart={() => null} figure={{ value: 5 }} />),
    )
    await act(async () =>
      view.render(
        <ChartCard title="R" chart={() => null} phase="loading" figure={{ value: null }} />,
      ),
    )
    expect(lines()).toBe(0)
    await act(async () =>
      view.render(
        <ChartCard title="R" chart={() => null} figure={{ value: 5, period: 'vs prior' }} />,
      ),
    )
    await act(async () =>
      view.render(
        <ChartCard title="R" chart={() => null} phase="loading" figure={{ value: null }} />,
      ),
    )
    expect(root.querySelector('[data-slot="chart-period-hold"]')?.getAttribute('data-hold')).toBe(
      'vs prior',
    )
    act(() => view.unmount())
    root.remove()
  })

  test('a loading card holds the footer of the last ready frame: gained, renamed and gone', async () => {
    const el = await mount(null)
    const frame = (props: Pick<ChartCardProps, 'phase' | 'footer'>) =>
      act(async () => root?.render(<ChartCard title="R" chart={() => null} {...props} />))
    const held = async (footer: ChartCardProps['footer']) => {
      await frame({ footer })
      await frame({ phase: 'loading' })
      return el.querySelector('[data-slot="chart-footer"]')?.textContent ?? null
    }
    expect(await held(undefined)).toBeNull()
    expect(
      await held({ line: ['18 of 18'], end: { label: 'Evaluated', value: '14:20' } }),
    ).toContain('Evaluated')
    expect(await held({ line: ['18 of 18'], end: { label: 'Checked', value: '14:20' } })).toContain(
      'Checked',
    )
    expect(await held(undefined)).toBeNull()
  })

  test('a card that was never ready has nothing to hold', () => {
    const el = html(<ChartCard title="R" chart={() => null} phase="loading" />)
    expect(el.querySelector('[data-slot="chart-footer"]')).toBeNull()
    expect(el.querySelector('[data-slot="chart-figure"]')).toBeNull()
  })
})

describe('ChartCard figure row holds its height while focus moves', () => {
  const periodBox = (el: HTMLElement): HTMLElement | null =>
    el.querySelector<HTMLElement>('[data-slot="chart-figure"] > [data-slot="chart-readout"]')

  test('an empty period keeps its one line below regular, and the row never wraps from regular up', async () => {
    const el = await mount(
      <ChartCard title="T" figure={{ value: 3, period: '' }} chart={() => <svg />} />,
    )
    const row = el.querySelector('[data-slot="chart-figure"]')!
    expect(row.className).toContain('@regular:flex-nowrap')
    const box = periodBox(el)!
    expect(box.textContent).toBe('')
    expect(box.className.split(' ')).toContain('h-4')
    expect(box.lastElementChild?.className).toContain('truncate')
  })

  test('the status shares the readout line with the period, whose box takes the rest of the row', async () => {
    const el = await mount(
      <ChartCard
        title="T"
        figure={{ value: 3, period: 'Tue 21:00', status: { tone: 'neutral', label: 'Skip' } }}
        chart={() => <svg />}
      />,
    )
    const box = periodBox(el)!
    expect(box.querySelector('[data-slot="chart-status"]')?.textContent).toBe('Skip')
    expect(box.className).toContain('flex-1')
    expect(box.className).toContain('tabular-nums')
    expect(
      el.querySelector('[data-slot="chart-figure"] > div:first-child [data-slot="chart-status"]'),
    ).toBeNull()
  })

  test('a period that only a hover fills has its line before the hover', async () => {
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    const at = (period: string | undefined) =>
      act(async () => {
        root?.render(<ChartCard title="T" figure={{ value: 3, period }} chart={() => <svg />} />)
      })
    await at(undefined)
    expect(periodBox(el)?.textContent).toBe('')
    expect(periodBox(el)?.className.split(' ')).toContain('h-4')
    await at('Wed 17:00')
    expect(periodBox(el)?.textContent).toBe('Wed 17:00')
    await at(undefined)
    expect(periodBox(el)?.textContent).toBe('')
    expect(periodBox(el)?.className.split(' ')).toContain('h-4')
  })
})
