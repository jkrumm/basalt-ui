/**
 * Counts in chips and in the names that carry them print in the provider's locale.
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { RailControlProvider } from '../shell/parts/grid'
import type { RailControl } from '../shell/parts/grid'
import { Header } from '../shell/parts/header'
import { rowName } from '../shell/parts/rail-text'
import { badgedLabel } from '../shell/parts/mobile/section-nav/parts'
import { CountBadge } from '../ui/badge'
import { createFormat } from './format'
import { shell } from './messages/shell'
import type { Translate } from './messages/use-messages'
import { BasaltProvider } from './provider'

afterEach(cleanup)

describe('counts under locale de', () => {
  test('a badged name groups a four-digit count', () => {
    const de = createFormat({ locale: 'de' })
    expect(rowName('Inbox', { count: 1200 }, de)).toBe('Inbox, 99+ (1.200)')
    const text = ((key: 'shell.badgeCount', label: string, count: number) =>
      shell[key](de, label, count)) as Translate<typeof shell>
    expect(badgedLabel('Inbox', { count: 1200 }, text, de)).toBe('Inbox, 99+ (1.200)')
    expect(badgedLabel('Inbox', { count: 99 }, text, de)).toBe('Inbox, 99')
    // A catalog's own separator stays around a capped count.
    const wide = ((key: 'shell.badgeCount', label: string, count: number) =>
      `${label}，${de.number(count)}`) as Translate<typeof shell>
    expect(badgedLabel('Inbox', { count: 1200 }, wide, de)).toBe('Inbox，99+ (1.200)')
    const countless = ((key: 'shell.badgeCount', label: string) =>
      `${label} has news`) as Translate<typeof shell>
    expect(badgedLabel('Inbox', { count: 5 }, countless, de)).toBe('Inbox has news')
  })

  test("a dot's lazy words are read at the locale", () => {
    const de = createFormat({ locale: 'de' })
    const label = (locale: string): string => (locale === 'de' ? 'Verbindung weg' : 'Offline')
    expect(rowName('Inbox', { dot: true, label }, de)).toBe('Inbox, Verbindung weg')
  })

  test('a header action names and shows its grouped badge', () => {
    const rail: RailControl = {
      state: 'auto',
      collapsed: false,
      setCollapsed: () => {},
      toggle: () => {},
    }
    render(
      <BasaltProvider locale="de">
        <RailControlProvider value={rail}>
          <Header
            brand={{ name: 'Argo' }}
            breadcrumb={null}
            globalControls={undefined}
            pathname="/"
            globalActions={[
              {
                kind: 'popover',
                id: 'inbox',
                label: 'Inbox',
                icon: () => <svg />,
                badge: 1200,
                content: () => null,
              },
            ]}
            asideTrigger={null}
            sizeClass="expanded"
          />
        </RailControlProvider>
      </BasaltProvider>,
    )
    expect(screen.getByRole('button', { name: 'Inbox (1.200)' }).textContent).toBe('1.200')
  })

  test('CountBadge groups its digits and its cap', () => {
    render(
      <BasaltProvider locale="de">
        <CountBadge count={1200} max={9999} />
        <CountBadge count={2000} max={1500} />
      </BasaltProvider>,
    )
    expect(screen.getByText('1.200')).toBeTruthy()
    expect(screen.getByText('1.500+')).toBeTruthy()
  })
})
