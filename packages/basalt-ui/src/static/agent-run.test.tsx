import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteAgentRun } from './agent-run'
import type { SiteAgentTurn } from './agent-run'

const TURNS: SiteAgentTurn[] = [
  { role: 'user', text: 'The check fails. Fix it.' },
  { role: 'agent', text: 'I run the check first.' },
  {
    tool: 'bash',
    input: 'make check',
    output: '1 finding in src/page.tsx',
    state: 'failed',
    stateLabel: 'Exit 1',
    duration: '4.1 s',
  },
  { tool: 'edit', state: 'ok', stateLabel: 'Saved' },
]

const render = (reveal?: boolean): string =>
  renderToStaticMarkup(
    <SiteAgentRun
      label="Agent run"
      roleLabels={{ user: 'You', agent: 'Assistant' }}
      turns={TURNS}
      {...(reveal === undefined ? {} : { reveal })}
    />,
  )

const html = render()

/** The markup of each row, in order. */
const rows = (markup: string): string[] => markup.split(/(?=<div data-turn=)/).slice(1)

describe('SiteAgentRun', () => {
  test('a log named by its label, one row per turn in order', () => {
    expect(html).toContain('role="log" aria-label="Agent run"')
    expect(rows(html).map((row) => /data-turn="(\w+)"/.exec(row)?.[1])).toEqual([
      'user',
      'agent',
      'tool',
      'tool',
    ])
  })

  test('the role labels are read aloud, not drawn', () => {
    const [user, agent] = rows(html)
    expect(user).toContain('<span class="sr-only">You</span> The check fails. Fix it.')
    expect(agent).toContain('<span class="sr-only">Assistant</span> I run the check first.')
  })

  test('a failed call carries the bad tone and its word, a good one the good tone', () => {
    const [, , failed, ok] = rows(html)
    for (const part of ['bg-bad-tint text-bad', 'Exit 1', 'make check', '4.1 s', '1 finding in']) {
      expect(failed).toContain(part)
    }
    expect(failed).not.toContain('text-good')
    expect(ok).toContain('bg-good-tint text-good')
    expect(ok).toContain('Saved')
  })

  test('reveal numbers every row, without it none', () => {
    expect(rows(render(true)).map((row) => /--i:(\d+)/.exec(row)?.[1])).toEqual([
      '0',
      '1',
      '2',
      '3',
    ])
    expect(html).not.toContain('--i')
  })

  test('no script and no handler', () => {
    expect(html).not.toContain('<script')
    expect(html).not.toMatch(/\son[a-z]+=/i)
  })
})
