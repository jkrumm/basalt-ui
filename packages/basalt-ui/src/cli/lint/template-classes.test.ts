import { describe, expect, it } from 'bun:test'
import { templateClassFindings } from './template-classes'

describe('motion-off-scale in templates', () => {
  it('still flags a duration class in a template class attribute', () => {
    const findings = templateClassFindings(
      '<div class="duration-300">x</div>\n',
      new Set(['motion-off-scale']),
    )
    expect(findings.map((finding) => finding.id)).toEqual(['basalt/motion-off-scale'])
  })

  it('passes a scale step in a template class attribute', () => {
    const findings = templateClassFindings(
      '<div class="duration-fast">x</div>\n',
      new Set(['motion-off-scale']),
    )
    expect(findings).toEqual([])
  })
})
