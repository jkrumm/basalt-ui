/**
 * Counts print in the provider's locale: a tab count and the filter count message group a four-digit
 * number under `de`, where the raw number printed `1234`.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs'
import { BasaltProvider } from './provider'
import { createFormat } from './format'
import { filters } from './messages/filters'

afterEach(cleanup)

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
    const message = filters['filters.count']
    if (typeof message !== 'function') throw new Error('filters.count is not a formatter')
    expect(message(createFormat({ locale: 'de' }), 12345)).toBe('Filters (12.345)')
  })
})
