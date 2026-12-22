import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { groupTokens } from '../tokens'
import { StatCard } from './stat-card'
import { StatCell } from './stat-cell'

afterEach(cleanup)

const app = groupTokens('app', { sessions: { light: '#2871c7', dark: '#5190f7' } })
const INK = 'color: var(--basalt-ink-figure, var(--basalt-app-sessions-ink))'

/** The elements of a render that set a color inline. */
const colored = (container: HTMLElement): Element[] => [
  ...container.querySelectorAll('[style*="color"]'),
]

describe('series on a stat', () => {
  for (const [name, Stat] of [
    ['StatCard', StatCard],
    ['StatCell', StatCell],
  ] as const) {
    test(`${name}: the figure alone takes the ink of its series, the unit keeps its own`, () => {
      const { container } = render(
        <Stat
          title="Sessions"
          value={12}
          unit="k"
          delta={{ value: '+3%', polarity: 'up-good', label: 'vs last week' }}
          series={app.sessions}
        />,
      )
      const [figure, ...rest] = colored(container)
      expect(rest).toEqual([])
      expect(figure?.hasAttribute('data-basalt-figure')).toBe(true)
      expect(figure?.getAttribute('style')).toContain(INK)
      expect(figure?.querySelector('span')?.className).toContain('text-muted-foreground')
    })

    test(`${name}: an absent figure stays muted, and no series sets no color`, () => {
      expect(
        colored(render(<Stat title="Sessions" value={null} series={app.sessions} />).container),
      ).toEqual([])
      expect(colored(render(<Stat title="Sessions" value={12} />).container)).toEqual([])
    })
  }
})
