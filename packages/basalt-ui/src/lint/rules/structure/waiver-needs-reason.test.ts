import { describe, expect, it } from 'bun:test'

import { UPSTREAM_SUBJECT } from '../../upstream'
import { dropMisreadDirectives } from './waiver-needs-reason'

const finding = (id: string, line: number, file = 'src/a.tsx', message = id) => ({
  file,
  line,
  id,
  message,
})

describe('dropMisreadDirectives', () => {
  it('drops the per-word unused directives on a line waiver-needs-reason reports', () => {
    const findings = [
      finding('basalt/waiver-needs-reason', 3),
      finding('oxlint/unused-directive', 3),
      finding('oxlint/unused-directive', 3),
    ]
    expect(dropMisreadDirectives(findings)).toEqual([finding('basalt/waiver-needs-reason', 3)])
  })

  it('keeps the unused directive of a reason that only lacks its Issue id', () => {
    const findings = [
      finding('basalt/waiver-needs-reason', 3, 'src/a.tsx', `\`${UPSTREAM_SUBJECT}\`: name it`),
      finding('oxlint/unused-directive', 3),
    ]
    expect(dropMisreadDirectives(findings)).toEqual(findings)
  })

  it('keeps an unused directive on any other line or file', () => {
    const findings = [
      finding('basalt/waiver-needs-reason', 3),
      finding('oxlint/unused-directive', 4),
      finding('oxlint/unused-directive', 3, 'src/b.tsx'),
    ]
    expect(dropMisreadDirectives(findings)).toEqual(findings)
  })
})
