/**
 * sk-9: the shipped reviewer pair. `agent/reviewer/rubric.md` is the tool-neutral rubric (items,
 * fail-closed rules, viewport applicability, severity, diff mode, output); the wrapper is the thin
 * subagent that points at it.
 *
 * The reviewer is a model, not a script (the CLI stays model-free), so these tests pin the
 * CONTRACT it scores by: the rubric text says each rule.
 */
import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { detectFindings } from '../../src/cli/shot/detect'
import type { ShotMetrics } from '../../src/cli/shot/types'

const REVIEWER = resolve(import.meta.dir, '../../agent/reviewer')
const rubric = readFileSync(join(REVIEWER, 'rubric.md'), 'utf8')
const wrapper = readFileSync(join(REVIEWER, 'basalt-design-reviewer.md'), 'utf8')
const siteWrapper = readFileSync(join(REVIEWER, 'basalt-site-reviewer.md'), 'utf8')
const rubricSite = readFileSync(join(REVIEWER, 'rubric-site.md'), 'utf8')
const detectSource = readFileSync(resolve(import.meta.dir, '../../src/cli/shot/detect.ts'), 'utf8')

/** The numbered items under a `### <axis>` heading, up to the next heading. */
function items(text: string, axis: string): number[] {
  const section = text.split(`### ${axis}\n`)[1]?.split(/\n#{2,3} /)[0] ?? ''
  return [...section.matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]))
}

const KNOWN: Record<string, number[]> = {
  Craft: items(rubric, 'Craft'),
  Expression: items(rubric, 'Expression'),
  Communication: items(rubric, 'Communication'),
}

describe('reviewer rubric', () => {
  it('lists every rubric item in order', () => {
    expect(KNOWN['Craft']).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(KNOWN['Expression']).toEqual([1, 2, 3, 4, 5, 6])
    expect(KNOWN['Communication']).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('cites only rubric items that exist, in the rubric and in the wrapper', () => {
    for (const text of [rubric, wrapper]) {
      const cited = [...text.matchAll(/\b(Craft|Expression|Communication) (\d+)\b/g)]
      expect(cited.length).toBeGreaterThan(0)
      for (const [, axis, n] of cited) expect(KNOWN[axis!]).toContain(Number(n))
    }
  })

  it('is tool-neutral: no tool names in the rubric', () => {
    expect(rubric).not.toContain('Agent tool')
    expect(rubric).not.toMatch(/\bTask\b/)
  })

  it('every craft-N rule the shot detector emits is a Craft item of the rubric', () => {
    const emitted = new Set(
      [...detectSource.matchAll(/rule: [`']craft-(\d+)\//g)].map((m) => Number(m[1])),
    )
    expect(emitted.size).toBeGreaterThan(0)
    for (const n of emitted) expect(KNOWN['Craft']).toContain(n)
    // `lint/*` maps to Craft 4 by default, which must exist; the mapping is written down.
    expect(rubric).toContain('`craft-N/*` → Craft N')
    expect(rubric).toContain('Craft 4 by default')
  })

  it('tags the measured, mobile and page items', () => {
    const craft = rubric.split('### Craft\n')[1]?.split('### Expression')[0] ?? ''
    for (const n of [1, 2, 3, 6, 7])
      expect(craft).toMatch(new RegExp(`^${n}\\. [^\\n]*\\*\\*\\[measured\\]\\*\\*`, 'm'))
    expect(craft).not.toMatch(/^5\. [^\n]*\*\*\[measured\]\*\*/m)
    expect(craft).toContain('axe owns them')
    expect(craft).toMatch(/\*\*\[mobile\]\*\*/)
    expect(rubric).toContain('**[page]**')
  })

  it('makes the sheets and the Read line mandatory', () => {
    expect(rubric).toContain("Read every anchor's `sheets` and every `_page` shot")
    expect(rubric).toContain('`scaleError` set')
    expect(rubric).toContain('Read: <sheet files>')
  })

  it('carries the banned-filler list', () => {
    for (const phrase of [
      '"Here you can see…"',
      '"at a glance"',
      '"Overview"',
      '"N/A"',
      'emoji in chrome',
    ]) {
      expect(rubric).toContain(phrase)
    }
  })

  it('states one bar, severities, the score and the output order', () => {
    expect(rubric).toContain('P0 and P1 fail the component; P2 and P3 are noted')
    expect(rubric.match(/P0 and P1 fail/g)).toHaveLength(1)
    for (const sev of ['P0', 'P1', 'P2', 'P3']) expect(rubric).toContain(`**${sev}**`)
    const order = ['content', 'layout', 'style'].map((w) => rubric.indexOf(`**${w}**`))
    expect(order.every((i) => i >= 0)).toBe(true)
    expect(order.toSorted((a, b) => a - b)).toEqual(order)
    expect(rubric).not.toMatch(/Score:|"score"/)
    expect(rubric).toContain('Stop: yes (<reason>)')
    expect(rubric).toContain('At most five findings')
    expect(rubric).toContain('with no floor')
    expect(rubric).toContain('Counts: P0 <a>, P1 <b>, P2 <c>, P3 <d>')
    expect(rubric).toContain('never a gate')
  })

  it('does not contradict the v3 doctrine: tinted delta badge, ink-inverted primary', () => {
    expect(rubric).toContain('tinted delta badge')
    expect(rubric).toContain('the primary action is ink-inverted')
    expect(rubric).not.toContain('text in its trend color')
    expect(rubric).not.toContain('references/catalogue.md')
    expect(rubric).not.toContain('references/states.md')
  })

  it('the DEGRADED banner can never close a round', () => {
    expect(rubric).toContain('DEGRADED: inline review by the builder')
    expect(rubric).toContain('never closes a round')
    expect(rubric).toContain('the last line is `Stop: no`')
  })
})

describe('reviewer wrapper', () => {
  it('has frontmatter whose name is the file stem and no spawn tool', () => {
    const front = wrapper.split('---')[1] ?? ''
    expect(front).toContain('name: basalt-design-reviewer')
    expect(front).toMatch(/tools: Read, Grep, Glob, Write\n/)
    expect(front).not.toContain('Agent')
    expect(front).toContain('model: sonnet')
    const siteFront = siteWrapper.split('---')[1] ?? ''
    expect(siteFront).toContain('model: sonnet')
  })

  it('stays within 40 lines and points at the rubric', () => {
    expect(wrapper.trimEnd().split('\n').length).toBeLessThanOrEqual(40)
    expect(wrapper).toContain('agent/reviewer/rubric.md')
  })

  it('keeps the honesty, fail-closed and Read-line obligations', () => {
    expect(wrapper).toContain('DEGRADED: inline review by the builder')
    expect(wrapper).toContain("Read every anchor's `sheets` and every `_page` shot")
    expect(wrapper).toContain('`scaleError` set')
    expect(wrapper).toContain('Read: <sheet files>')
    expect(wrapper).toContain('metrics.json unreadable')
    expect(wrapper).toContain('`unverified` counts as fail')
  })

  it('writes last.json into the out dir named by .basalt/last-shot.json', () => {
    expect(wrapper).toContain('.basalt/last-shot.json')
    expect(wrapper).toContain('`last.json` in the shot out dir')
    expect(rubric).toContain('`last.json` in the shot out dir')
  })
})

/** A healthy out dir, minus what `over` breaks. */
function metrics(over: Partial<ShotMetrics> = {}): ShotMetrics {
  return {
    version: 1,
    generatedAt: '2026-11-13T00:00:00.000Z',
    base: 'http://x',
    routes: ['/'],
    viewports: ['desktop', 'mobile'],
    schemes: ['light'],
    states: ['rest'],
    scale: [],
    anchors: [],
    shots: [],
    ...over,
  }
}

describe('reviewer fails closed, keys mobile items and diffs rounds', () => {
  it('names each fail-closed case', () => {
    expect(rubric).toContain('"metrics.json unreadable"')
    expect(rubric).toContain('"no anchors"')
    expect(rubric).toContain('Craft 1 is `unverified` for every component')
  })

  it('the detector flags an unread scale P1, as the rubric reads it', () => {
    const found = detectFindings(metrics()).find((f) => f.rule === 'craft-1/scale-error')
    expect(found?.severity).toBe('P1')
  })

  it('says n/a for a mobile clause nobody declared, never failed or unverified', () => {
    expect(rubric).toContain(
      'every `[mobile]` clause is `n/a`: not scored, not failed, not `unverified`',
    )
  })

  it('states the diff labels and the regression verdict', () => {
    for (const phrase of [
      'regression: yes',
      'regression: no',
      'never a gate',
      '`new`',
      '`carried`',
      '`fixed`',
    ]) {
      expect(rubric).toContain(phrase)
    }
  })
})

describe('reviewer findings, stop rule and verdicts', () => {
  it('writes no score: the findings are the output and shot detect computes the number', () => {
    for (const text of [rubric, rubricSite, wrapper, siteWrapper]) {
      expect(text).not.toMatch(/Score:|"score"/)
    }
    expect(rubric).toContain('The reviewer writes no score.')
  })

  it('states the stop rule in both rubrics: the third round, a finding carried twice, thrash', () => {
    for (const text of [rubric, rubricSite]) {
      expect(text).toContain('Stop: yes (<reason>)')
      expect(text).toContain('the third round')
      expect(text).toContain('persisted twice')
      expect(text).toContain('thrash')
    }
  })

  it('reads the owner verdicts in both rubrics and both wrappers', () => {
    for (const text of [rubric, rubricSite, wrapper, siteWrapper]) {
      expect(text).toContain('docs/design/verdicts.md')
    }
  })
})
