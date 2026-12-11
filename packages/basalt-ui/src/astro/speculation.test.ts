import { describe, expect, it } from 'bun:test'
import { SPECULATION_HEADER, SPECULATION_RULES_FILE, speculationRules } from './speculation'

describe('speculationRules', () => {
  const rules = JSON.parse(speculationRules()) as {
    prefetch: { where: { and: unknown[] }; eagerness: string }[]
    prerender?: unknown
  }

  it('prefetches same-origin links at moderate eagerness, excluding /demo and files', () => {
    expect(rules.prefetch).toHaveLength(1)
    expect(rules.prefetch[0]?.eagerness).toBe('moderate')
    expect(rules.prefetch[0]?.where.and).toEqual([
      { href_matches: '/*' },
      { not: { href_matches: '/demo*' } },
      { not: { href_matches: '/*.*' } },
    ])
  })

  it('lists each excluded pattern as a not-clause beside /demo*, and changes nothing else', () => {
    const exclude = ['/room*', '/api/*']
    const withExclude = JSON.parse(speculationRules(exclude)) as typeof rules
    expect(withExclude.prefetch[0]?.where.and).toEqual([
      { href_matches: '/*' },
      { not: { href_matches: '/demo*' } },
      { not: { href_matches: '/room*' } },
      { not: { href_matches: '/api/*' } },
      { not: { href_matches: '/*.*' } },
    ])
    expect(withExclude.prefetch[0]?.eagerness).toBe('moderate')
    expect(speculationRules([])).toBe(speculationRules())
  })

  it('never prerenders', () => {
    expect(rules.prerender).toBeUndefined()
  })
})

describe('the header', () => {
  it('points at the rules file as a quoted structured string', () => {
    expect(SPECULATION_RULES_FILE).toBe('speculationrules.json')
    expect(SPECULATION_HEADER).toBe('Speculation-Rules: "/speculationrules.json"')
  })
})
