/**
 * Counts print in the provider's locale: a tab count and the filter count message group a four-digit
 * number under `de`, where the raw number printed `1234`.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs'
import { BasaltProvider } from './provider'
import { common } from './messages/common'
import { flow } from './messages/flow'
import { useMessages } from './messages/use-messages'

afterEach(cleanup)

function FilterCount({ n }: { n: number }): ReactElement {
  const t = useMessages(common)
  return <span>{t('common.filtersCount', n)}</span>
}

function FlowCount({ id, n }: { id: 'flow.issues' | 'flow.toFix'; n: number }): ReactElement {
  const t = useMessages(flow)
  return <span>{t(id, n)}</span>
}

describe('counts under locale de', () => {
  test('a tab count groups its thousands', () => {
    const view = render(
      <BasaltProvider locale="de">
        <Tabs defaultValue="a">
          <TabsList aria-label="Sections">
            <TabsTrigger value="a" count={1234}>
              Activity
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </BasaltProvider>,
    )
    const badge = view.container.querySelector('[data-badge="count"]')
    expect(badge?.textContent).toBe('1.234')
  })

  test('the filter count message groups its number', () => {
    const view = render(
      <BasaltProvider locale="de">
        <FilterCount n={12345} />
      </BasaltProvider>,
    )
    expect(view.container.textContent).toBe('Filters (12.345)')
  })

  test('the flow issue count groups its number', () => {
    const view = render(
      <BasaltProvider locale="de">
        <FlowCount id="flow.issues" n={12345} />
      </BasaltProvider>,
    )
    expect(view.container.textContent).toBe('12.345 issues')
  })

  test('the flow fix count groups its number', () => {
    const view = render(
      <BasaltProvider locale="de">
        <FlowCount id="flow.toFix" n={12345} />
      </BasaltProvider>,
    )
    expect(view.container.textContent).toBe('Fix these 12.345 before it runs')
  })
})
