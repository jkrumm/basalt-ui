/**
 * A link tab is drawn as the bar's `pill` trigger. The two differ in the state they read
 * (`aria-current` for a link, `data-selected` for a tab), so this holds the rest of their classes equal.
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'bun:test'
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs'
import { LinkTabs } from './link-tabs'

afterEach(cleanup)

const classes = (element: Element): string[] =>
  [...element.classList]
    .map((name) => name.replace('aria-[current=page]:', 'data-selected:'))
    // A link cannot be disabled, and lies in no vertical list.
    .filter((name) => !name.startsWith('data-disabled:'))
    .sort()

test('a link tab wears the classes of a pill trigger', () => {
  render(
    <>
      <Tabs variant="pill" value="a">
        <TabsList aria-label="Views">
          <TabsTrigger value="a">Tab</TabsTrigger>
        </TabsList>
      </Tabs>
      <LinkTabs label="Rooms" links={[{ label: 'Link', href: '#link' }]} />
    </>,
  )
  expect(classes(screen.getByRole('link'))).toEqual(classes(screen.getByRole('tab')))
})
