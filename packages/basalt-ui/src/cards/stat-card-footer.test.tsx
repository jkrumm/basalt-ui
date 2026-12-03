/** `StatCard` footer in a loading or failed card: no figure shows beside a state that says none. */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import type { FootFacts, StatCardProps } from './contract'
import { StatCard } from './stat-card'

afterEach(cleanup)

const footer: FootFacts = [
  { label: 'Peak', value: 5 },
  { label: 'Open', value: '12' },
]
const facts = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('[data-slot="stat-footer"] dd'),
]
const labels = (): (string | null)[] =>
  [...document.querySelectorAll('[data-slot="stat-footer"] dt')].map((dt) => dt.textContent)

function card(props: Partial<StatCardProps>): void {
  render(<StatCard title="Leads" value={9} footer={footer} {...(props as object)} />)
}

describe('StatCard footer by phase', () => {
  test('ready prints the values', () => {
    card({})
    expect(facts().map((dd) => dd.textContent)).toEqual(['5', '12'])
  })

  test('loading draws a bar per value, keeps the labels and prints no figure', () => {
    card({ phase: 'loading' })
    expect(labels()).toEqual(['Peak', 'Open'])
    expect(facts().map((dd) => dd.textContent)).toEqual(['', ''])
    expect(facts().every((dd) => dd.querySelector('[aria-hidden="true"]') !== null)).toBe(true)
    expect(document.querySelector('[data-slot="stat-footer"]')?.textContent).not.toMatch(/\d/)
  })

  test('error prints the muted dash for each value', () => {
    card({ phase: { tag: 'error', retry: () => undefined } })
    expect(labels()).toEqual(['Peak', 'Open'])
    expect(facts().map((dd) => dd.textContent)).toEqual(['–', '–'])
    expect(facts()[0]?.className).toContain('text-muted-foreground')
  })

  test('empty prints the muted dash for each value, as error does', () => {
    card({ phase: 'ready', empty: { cause: 'Nothing yet' } })
    expect(labels()).toEqual(['Peak', 'Open'])
    expect(facts().map((dd) => dd.textContent)).toEqual(['–', '–'])
    expect(facts()[0]?.className).toContain('text-muted-foreground')
  })

  test("a StatCard error prints the page's message in place of the default", () => {
    card({ phase: { tag: 'error', message: 'The CRM is down.', retry: () => undefined } })
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('The CRM is down.')
    expect(document.querySelector('[role="alert"]')?.textContent).not.toContain('Could not load')
  })

  test('the footer row holds its minimum height at every phase', () => {
    for (const phase of ['ready', 'loading', { tag: 'error', retry: () => undefined }] as const) {
      card({ phase })
      expect(document.querySelector('[data-slot="stat-footer"]')?.className).toContain('min-h-10')
      cleanup()
    }
  })
})

describe('StatCard empty with a query', () => {
  const query = (data: unknown) => ({ isPending: false, isError: false, error: null, data })

  test('an object result draws the figure although `empty` has no `when`', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      card({ phase: query({ runs: [1] }), empty: { cause: 'No runs yet' } })
      expect(document.querySelector('[data-slot="card-phase"]')?.getAttribute('data-phase')).toBe(
        'ready',
      )
      expect(document.querySelector('[data-slot="stat-figure"]')?.textContent).toContain('9')
      expect(document.body.textContent).not.toContain('No runs yet')
      expect(warn.mock.calls[0]?.[0]).toContain('StatCard')
    } finally {
      warn.mockRestore()
    }
  })

  test('an empty array still draws the cause', () => {
    card({ phase: query([]), empty: { cause: 'No runs yet' } })
    expect(document.querySelector('[data-slot="card-phase"]')?.getAttribute('data-phase')).toBe(
      'empty',
    )
    expect(document.body.textContent).toContain('No runs yet')
  })
})
