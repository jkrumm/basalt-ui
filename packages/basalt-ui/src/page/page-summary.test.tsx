/**
 * `PageSummary`: a headline sentence that carries a live number, an optional facts line, an
 * optional aside and a loading skeleton of the same shape. The geometry (a wrapped line never opens
 * with the dot) is `tests/layout/page-kit.layout.test.ts`'s; here the markup and the class rules.
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { IntlScope } from '../core/provider-props'
import { PageSummary } from './page-summary'

afterEach(cleanup)

const slots = (name: string): string[] =>
  [...document.querySelectorAll(`[data-slot="${name}"]`)].map((el) => el.textContent ?? '')

describe('PageSummary', () => {
  test('actions stand at the head, and are absent while it loads', () => {
    const actions = [{ id: 'export', label: 'Export', run: () => {} }] as const
    const { rerender } = render(<PageSummary sentence="All well" actions={actions} />)
    expect(
      screen.getByRole('button', { name: 'Export' }).closest('[data-slot="page-summary-actions"]'),
    ).not.toBeNull()
    rerender(<PageSummary phase="loading" sentence="All well" actions={actions} />)
    expect(screen.queryByRole('button', { name: 'Export' })).toBeNull()
  })

  test("size='page' sets the headline and facts steps, loaded and loading", () => {
    const { rerender } = render(<PageSummary size="page" sentence="All well" facts={['a']} />)
    expect(screen.getByRole('heading').className).toContain('text-answer')
    rerender(<PageSummary size="page" phase="loading" facts={[]} />)
    expect(document.querySelector('.text-answer')).not.toBeNull()
  })

  test('renders the sentence as an h2 headline', () => {
    render(<PageSummary sentence="12 open, 3 need you" />)
    expect(screen.getByRole('heading', { level: 2, name: '12 open, 3 need you' })).toBeDefined()
  })

  test('a paused first read says it is offline and is not busy', () => {
    const paused = { isPending: true, isError: false, error: null, fetchStatus: 'paused' as const }
    render(<PageSummary phase={paused} sentence="12 open" facts={['a']} />)
    expect(screen.getByText(/You are offline/)).toBeDefined()
    expect(document.querySelector('[aria-busy]')).toBeNull()
    expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(0)
    expect(screen.queryByRole('heading')).toBeNull()
  })

  test('renders facts in order and drops null, false, undefined and empty ones', () => {
    render(
      <PageSummary
        sentence="12 open"
        facts={['3 need you', null, false, undefined, '', 'oldest 2 d']}
      />,
    )
    expect(slots('page-summary-fact')).toEqual(['3 need you', 'oldest 2 d'])
  })

  test('no facts line at all when every fact drops', () => {
    render(<PageSummary sentence="12 open" facts={[null, false]} />)
    expect(document.querySelector('[data-slot="page-summary-facts"]')).toBeNull()
  })

  test('no facts line when none are passed', () => {
    render(<PageSummary sentence="12 open" />)
    expect(document.querySelector('[data-slot="page-summary-facts"]')).toBeNull()
  })

  test('the aside renders beside the headline', () => {
    render(<PageSummary sentence="12 open" aside="Today" />)
    expect(slots('page-summary-aside')).toEqual(['Today'])
  })

  test('loading renders a busy skeleton of the same shape and no content', () => {
    render(<PageSummary phase="loading" />)
    const root = document.querySelector('[data-slot="page-summary"]')
    expect(root?.getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByRole('heading')).toBeNull()
    // One headline line at every width: the line count of a short sentence, so the page does not jump.
    expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(1)
  })

  test('loading keeps a facts-line skeleton when facts are expected', () => {
    render(<PageSummary phase="loading" facts={['x']} />)
    expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2)
  })

  test('a pending query is the skeleton and a settled one shows the sentence', () => {
    const pending = { isPending: true, isError: false, error: null }
    const { rerender } = render(<PageSummary phase={pending} facts={['x']} />)
    expect(document.querySelector('[data-slot="page-summary"]')?.getAttribute('aria-busy')).toBe(
      'true',
    )
    expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2)
    rerender(
      <PageSummary phase={{ isPending: false, isError: false, error: null }} sentence="3 open" />,
    )
    expect(screen.getByRole('heading', { level: 2, name: '3 open' })).toBeDefined()
  })

  test('an error phase with no sentence says its cause with a Retry and keeps the line height', () => {
    let retried = 0
    const phase = { tag: 'error' as const, message: 'library index down', retry: () => retried++ }
    render(<PageSummary phase={phase} facts={[]} />)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('library index down')
    expect(alert.getAttribute('class')).toContain('h-lh')
    screen.getByRole('button', { name: 'Retry' }).click()
    expect(retried).toBe(1)
    const root = document.querySelector('[data-slot="page-summary"]')
    expect(root?.hasAttribute('aria-busy')).toBe(false)
    expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(0)
    expect([...(root?.children ?? [])]).toHaveLength(2)
  })

  test('the error arm Retry reads its word from common.retry', () => {
    render(
      <IntlScope messages={{ 'common.retry': 'Erneut' }}>
        <PageSummary phase={{ tag: 'error', message: 'x', retry: () => {} }} />
      </IntlScope>,
    )
    expect(screen.getByRole('button', { name: 'Erneut' })).toBeDefined()
  })

  test('a failed query carries its message and its refetch into the summary', () => {
    let refetched = 0
    const failed = {
      isPending: false,
      isError: true,
      error: new Error('x'),
      refetch: () => refetched++,
    }
    render(<PageSummary phase={failed} />)
    expect(screen.getByRole('alert').textContent).toContain('x')
    screen.getByRole('button', { name: 'Retry' }).click()
    expect(refetched).toBe(1)
  })

  test('a forbidden error offers no Retry', () => {
    render(<PageSummary phase={{ tag: 'error', kind: 'forbidden', retry: () => {} }} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('alert').textContent).toContain('access')
  })

  test('a bare error phase holds the line empty: the frames on the page say what failed', () => {
    for (const phase of [{ tag: 'error' as const }]) {
      const { unmount } = render(<PageSummary phase={phase} facts={[]} />)
      const root = document.querySelector('[data-slot="page-summary"]')
      expect(root?.hasAttribute('aria-busy')).toBe(false)
      expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(0)
      expect(screen.queryByRole('heading')).toBeNull()
      const lines = [...(root?.children ?? [])].map((el) => el.getAttribute('class') ?? '')
      expect(screen.queryByRole('alert')).toBeNull()
      expect(lines[0]).toContain('h-lh')
      expect(lines[0]).toContain('text-lg')
      expect(lines).toHaveLength(2)
      unmount()
    }
  })

  test('an error phase keeps a sentence it was given and is not busy', () => {
    render(<PageSummary phase={{ tag: 'error' }} sentence="3 open" />)
    expect(screen.getByRole('heading', { level: 2, name: '3 open' })).toBeDefined()
    expect(document.querySelector('[data-slot="page-summary"]')?.hasAttribute('aria-busy')).toBe(
      false,
    )
  })

  test('server markup carries the slots', () => {
    const html = renderToString(<PageSummary sentence="1 open" facts={['a', 'b']} />)
    expect(html).toContain('data-slot="page-summary-facts"')
    expect(html.match(/data-slot="page-summary-fact"/g)).toHaveLength(2)
  })
})

describe('PageSummary classes (the separator law)', () => {
  const classOf = (slot: string): string =>
    document.querySelector(`[data-slot="${slot}"]`)?.getAttribute('class') ?? ''

  test('the facts are sans xs muted, never mono or tabular', () => {
    render(<PageSummary sentence="1 open" facts={['a']} />)
    const c = classOf('page-summary-facts')
    expect(c).toContain('text-xs')
    expect(c).toContain('text-muted-foreground')
    expect(c).not.toMatch(/mono|tabular/)
  })

  test('the sentence is the head face, never mono, and keeps its word spaces', () => {
    render(<PageSummary sentence="1 open" />)
    const c = document.querySelector('h2')?.getAttribute('class') ?? ''
    expect(c).toContain('font-head')
    expect(c).toContain('word-head')
    expect(c).not.toContain('mono')
  })

  test('the separator is a pseudo-element of every fact, never a text node', () => {
    render(<PageSummary sentence="1 open" facts={['a', 'b']} />)
    expect(classOf('page-summary-fact')).toContain("before:content-['·']")
    expect(slots('page-summary-fact')).toEqual(['a', 'b'])
  })

  test('the dot sits in the gap before its fact and the list clips inline overflow', () => {
    render(<PageSummary sentence="1 open" facts={['a']} />)
    expect(classOf('page-summary-fact')).toContain('before:inset-s-[calc(-1*var(--facts-gap))]')
    expect(classOf('page-summary-fact')).toContain('before:w-(--facts-gap)')
    expect(classOf('page-summary-facts')).toContain('overflow-x-clip')
    expect(classOf('page-summary-facts')).toContain('flex-wrap')
  })

  test('the dot is placed logically: no physical offset that flips wrong under rtl', () => {
    render(<PageSummary sentence="1 open" facts={['a']} />)
    expect(classOf('page-summary-fact')).not.toMatch(/before:(left|right|-?translate)/)
  })

  test('a focus ring on a focusable fact sits outside its glyphs, with room inside the clip', () => {
    render(<PageSummary sentence="1 open" facts={['a']} />)
    expect(classOf('page-summary-fact')).toContain('focus-visible:outline-offset-1')
    expect(classOf('page-summary-facts')).toContain('px-1')
    expect(classOf('page-summary-facts')).toContain('-mx-1')
  })
})
