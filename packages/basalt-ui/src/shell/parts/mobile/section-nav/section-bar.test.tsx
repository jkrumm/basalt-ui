import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { NavBadge } from '../../../core/types'
import { axeLabelInName, renderInRouter } from '../../rail-test-kit'
import type { BarSection } from './model'
import { SectionBar } from './section-bar'

afterEach(cleanup)

const slot = (label: string, caption: string, badge: NavBadge): BarSection => ({
  id: label,
  label,
  caption,
  icon: undefined,
  rows: [],
  active: false,
  badge,
  only: undefined,
})

describe('SectionBar', () => {
  test('axe finds the visible text of a badged item in its name', async () => {
    const { container } = await renderInRouter(
      <SectionBar
        model={{
          sections: [
            slot('Staging', 'Staging', { count: 16 }),
            slot('Staging environments', 'Staging', { count: 1200 }),
            slot('Quality assurance', 'QA', { count: 3, text: 'failed' }),
            slot('Jobs', 'Jobs', { count: 1200, text: 'failed' }),
          ],
          more: { badge: { count: 2 }, active: false, rows: 1 },
          left: [],
        }}
        openId={null}
        listId="list"
        onSection={() => undefined}
        showMore
        moreOpen={false}
        onMore={() => undefined}
        hidden={false}
      />,
    )
    const result = await axeLabelInName(container)
    expect(result.passes.flatMap((pass) => pass.nodes)).toHaveLength(5)
    expect([...result.violations, ...result.incomplete]).toEqual([])
    for (const name of [
      'Staging, 16',
      'Staging, 99+ (1,200), Staging environments',
      'QA, 3 failed, Quality assurance',
      'Jobs, 99+ (1,200) failed',
      'More, 2',
    ]) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
  })
})
