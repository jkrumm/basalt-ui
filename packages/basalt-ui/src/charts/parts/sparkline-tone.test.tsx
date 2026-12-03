import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Sparkline } from '../../core/spark/sparkline'

afterEach(cleanup)

describe('Sparkline tone', () => {
  test('tone="warn" paints the line, its area and the now dot in warn', () => {
    const { container } = render(
      <Sparkline points={[1, 3, 2]} sentence="Queue" height={40} form="area" tone="warn" />,
    )
    const line = container.querySelector('[data-slot="spark-line"]')
    expect(line?.getAttribute('data-tone')).toBe('warn')
    expect(line?.getAttribute('class')).toContain('text-warn')
    expect(container.querySelector('defs')?.getAttribute('class')).toContain('text-warn')
    expect(container.querySelector('[data-slot="spark-now"]')?.getAttribute('style')).toContain(
      '--basalt-warn',
    )
  })

  test('neutral is the default: the muted ink and the foreground dot', () => {
    const { container } = render(<Sparkline points={[1, 3, 2]} sentence="Queue" height={40} />)
    const line = container.querySelector('[data-slot="spark-line"]')
    expect(line?.getAttribute('data-tone')).toBe('neutral')
    expect(line?.getAttribute('class')).toContain('text-muted-foreground')
    expect(container.querySelector('[data-slot="spark-now"]')?.getAttribute('style')).toContain(
      '--color-foreground',
    )
  })
})
