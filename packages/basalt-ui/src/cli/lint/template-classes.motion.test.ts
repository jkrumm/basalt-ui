import { describe, expect, it } from 'bun:test'
import { templateClassFindings } from './template-classes'

const findingsFor = (token: string) =>
  templateClassFindings(`<div class={\`${token}\`}>x</div>\n`, new Set(['motion-off-scale'])).map(
    (finding) => finding.id,
  )

describe('motion-off-scale in templates', () => {
  it('flags a number and an interpolated duration', () => {
    expect(findingsFor('duration-300')).toEqual(['basalt/motion-off-scale'])
    expect(findingsFor('delay-${index}')).toEqual(['basalt/motion-off-scale'])
  })

  it('passes a scale step', () => {
    expect(findingsFor('duration-fast')).toEqual([])
  })
})
