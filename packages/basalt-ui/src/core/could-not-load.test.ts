import { describe, expect, test } from 'bun:test'
import { common } from './messages/common'
import { plainMessages } from './messages/use-messages'

/** The catalogue's title-named load error, without its closing period (the test names the words). */
const couldNotLoad = (label = ''): string =>
  plainMessages(common)('common.couldNotLoad', label).replace(/\.$/, '')

describe('couldNotLoad', () => {
  test("keeps the title's casing: a name is never lower-cased", () => {
    for (const title of ['Cloudflare', 'Google', 'Practice record', 'iPhone battery', 'KPI']) {
      expect(couldNotLoad(title)).toBe(`Could not load ${title}`)
    }
    expect(couldNotLoad('  Router ')).toBe('Could not load Router')
  })

  test('a title that already ends in a mark keeps that mark alone', () => {
    expect(plainMessages(common)('common.couldNotLoad', 'Why?')).toBe('Could not load Why?')
    expect(
      plainMessages(common)('common.couldNotLoad', 'Is this month running faster than usual?'),
    ).toBe('Could not load Is this month running faster than usual?')
    expect(plainMessages(common)('common.couldNotLoad', 'Revenue.')).toBe('Could not load Revenue.')
    // A noun that ends in a bracket reads as before.
    expect(plainMessages(common)('common.couldNotLoad', 'Revenue (USD)')).toBe(
      'Could not load Revenue (USD).',
    )
  })

  test('a missing or blank label is the bare title', () => {
    expect(couldNotLoad()).toBe('Could not load')
    expect(couldNotLoad('   ')).toBe('Could not load')
  })
})
