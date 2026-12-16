import { describe, expect, test } from 'bun:test'
import { createFormat } from './format'

const f = createFormat({ locale: 'en', timeZone: 'UTC' })
const AT = new Date('2026-09-02T15:04:05Z')

describe('number, percent, money', () => {
  test('group and round per the locale', () => {
    expect(f.number(12480)).toBe('12,480')
    expect(f.number(-0)).toBe('0')
    expect(f.number(1.23456, { maximumFractionDigits: 2 })).toBe('1.23')
    expect(f.percent(0.42)).toBe('42%')
    expect(f.percent(0.4237, { minimumFractionDigits: 1, maximumFractionDigits: 1 })).toBe('42.4%')
    expect(f.money(12.5, 'USD')).toBe('$12.50')
    expect(f.money(1234, 'JPY')).toBe('¥1,234')
  })
})

describe('year', () => {
  const at = new Date('2025-12-31T20:00:00Z')

  test('is the calendar year in the format zone, not the host zone', () => {
    expect(createFormat({ timeZone: 'UTC' }).year(at)).toBe(2025)
    expect(createFormat({ timeZone: 'Asia/Tokyo' }).year(at)).toBe(2026)
    expect(createFormat({ timeZone: 'America/Los_Angeles' }).year(at)).toBe(2025)
  })

  test('reads the year in Gregorian digits whatever the locale', () => {
    expect(createFormat({ locale: 'th-TH', timeZone: 'UTC' }).year(at)).toBe(2025)
  })

  test('a non-finite instant has no year', () => {
    expect(f.year(Number.NaN)).toBeNaN()
  })
})

describe('date, dateTime, time', () => {
  test('styles', () => {
    expect(f.date(AT)).toBe('Sep 2, 2026')
    expect(f.date(AT, 'long')).toBe('September 2, 2026')
    expect(f.date(AT, 'month')).toBe('September 2026')
    expect(f.date(AT, 'weekday')).toBe('Wed')
    expect(f.date(AT, 'day')).toBe('Sep 2')
    expect(f.date('2026-11-12', 'day')).toBe('Nov 12')
    expect(createFormat({ locale: 'de' }).date(AT, 'day')).toBe('2. Sept.')
    expect(f.dateTime(AT)).toMatch(/^Sep 2, 2026(,| at) 3:04\sPM$/)
    expect(f.time(AT)).toMatch(/^3:04\sPM$/)
    expect(f.time(AT, { hour12: false })).toBe('15:04')
  })

  test('epoch milliseconds and an explicit zone', () => {
    expect(f.time(AT.getTime(), { timeZone: 'Asia/Tokyo' })).toMatch(/^12:04\sAM$/)
  })

  test('English prints Sep, not Sept, for any region', () => {
    expect(createFormat({ locale: 'en-GB' }).date(AT)).toBe('2 Sep 2026')
  })

  test('a CalendarDate ignores o.timeZone', () => {
    expect(f.date('2026-09-02', 'short', { timeZone: 'Pacific/Auckland' })).toBe('Sep 2, 2026')
  })
})

describe('relative', () => {
  const now = AT.getTime()
  test('picks the unit by magnitude and rounds before promoting', () => {
    expect(f.relative(now - 3 * 3_600_000, now)).toBe('3 hours ago')
    expect(f.relative(now + 2 * 86_400_000, now)).toBe('in 2 days')
    expect(f.relative(now - 59.6 * 60_000, now)).toBe('1 hour ago')
    expect(f.relative(now, now)).toBe('now')
    expect(f.relative(new Date(now - 1000), new Date(now))).toBe('now')
  })

  test('is deterministic when now is passed', () => {
    expect(f.relative(0, 86_400_000)).toBe(f.relative(0, 86_400_000))
  })
})

describe('bytes', () => {
  const de = createFormat({ locale: 'de' })

  test('binary steps with one fraction digit above B', () => {
    expect([f.bytes(512), f.bytes(1536), f.bytes(5 * 1024 ** 3)]).toEqual([
      '512 B',
      '1.5 KB',
      '5.0 GB',
    ])
    expect([de.bytes(512), de.bytes(1536), de.bytes(5 * 1024 ** 3)]).toEqual([
      '512 B',
      '1,5 KB',
      '5,0 GB',
    ])
  })

  test('steps up at the printed figure, groups past TB, and keeps the sign', () => {
    expect(f.bytes(0)).toBe('0 B')
    expect(f.bytes(1023)).toBe('1,023 B')
    expect(f.bytes(1023.6)).toBe('1.0 KB')
    expect(f.bytes(1024 ** 2 - 1)).toBe('1.0 MB')
    expect(f.bytes(2048 * 1024 ** 4)).toBe('2,048.0 TB')
    expect(de.bytes(2048 * 1024 ** 4)).toBe('2.048,0 TB')
    expect(f.bytes(-1536)).toBe('-1.5 KB')
    expect(f.bytes(Number.NaN)).toBe('—')
  })
})

describe('relative compact', () => {
  const now = AT.getTime()
  const day = 86_400_000
  const de = createFormat({ locale: 'de' })
  const compact = (format: typeof f, days: number) =>
    format.relative(now - days * day, now, { style: 'compact' })

  test('the narrow form for days, weeks and months, counted in digits', () => {
    expect([1, 3, 7, 14, 31, 92].map((n) => compact(f, n))).toEqual([
      '1d ago',
      '3d ago',
      '1w ago',
      '2w ago',
      '1mo ago',
      '3mo ago',
    ])
    expect([1, 3, 7, 14, 31, 92].map((n) => compact(de, n))).toEqual([
      'vor 1 Tag',
      'vor 3 Tagen',
      'vor 1 Wo.',
      'vor 2 Wo.',
      'vor 1\u00a0Monat',
      'vor 3 Monaten',
    ])
  })

  test('under a minute reads as now', () => {
    expect(compact(f, 0)).toBe('now')
    expect(compact(de, 0)).toBe('jetzt')
  })

  test('long stays the default', () => {
    for (const days of [1, 3, 7, 14, 31, 92]) {
      expect(f.relative(now - days * day, now, { style: 'long' })).toBe(
        f.relative(now - days * day, now),
      )
    }
    expect([1, 3, 14, 92].map((n) => f.relative(now - n * day, now))).toEqual([
      'yesterday',
      '3 days ago',
      '2 weeks ago',
      '3 months ago',
    ])
    expect(de.relative(now - 14 * day, now)).toBe('vor 2 Wochen')
  })
})

const intl = (locale: string, n: number, unit: Intl.RelativeTimeFormatUnit) =>
  new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' }).format(n, unit)

describe('relative short', () => {
  const now = AT.getTime()
  const minute = 60_000
  const hour = 3_600_000
  const day = 86_400_000
  const de = createFormat({ locale: 'de' })
  const cases: [string, number, number, Intl.RelativeTimeFormatUnit][] = [
    ['5 minutes', 5 * minute, 5, 'minute'],
    ['3 hours', 3 * hour, 3, 'hour'],
    ['1 day', day, 1, 'day'],
    ['2 days', 2 * day, 2, 'day'],
    ['14 days', 14 * day, 2, 'week'],
  ]

  test.each(cases)('%s matches Intl short, in the past and the future', (_, age, n, unit) => {
    expect(f.relative(now - age, now, { style: 'short' })).toBe(intl('en', -n, unit))
    expect(f.relative(now + age, now, { style: 'short' })).toBe(intl('en', n, unit))
  })

  test('de prints the locale short names', () => {
    expect(de.relative(now - 5 * minute, now, { style: 'short' })).toBe(intl('de', -5, 'minute'))
  })

  test('under a minute reads as the long form now', () => {
    expect(f.relative(now, now, { style: 'short' })).toBe(f.relative(now, now))
  })
})

describe('duration, plural', () => {
  test('clock form of milliseconds', () => {
    expect(f.duration(3_723_000)).toBe('1:02:03')
    expect(f.duration(252_000)).toBe('04:12')
    expect(f.duration(-5)).toBe('00:00')
  })

  test('words: the two largest units, rounded at the smaller', () => {
    expect(f.duration(12 * 3_600_000 + 29 * 60_000 + 51_000, 'words')).toBe('12 hr 30 min')
    expect(f.duration(52 * 3_600_000, 'words')).toBe('2 days 4 hr')
    expect(f.duration(45_000, 'words')).toBe('45 sec')
    expect(f.duration(0, 'words')).toBe('0 sec')
    expect(f.duration(59 * 60_000 + 50_000, 'words')).toBe('59 min 50 sec')
    expect(f.duration(2 * 3_600_000 - 20_000, 'words')).toBe('2 hr')
    expect(f.duration(86_400_000 - 20_000, 'words')).toBe('1 day')
    expect(f.duration(3 * 3_600_000 + 10_000, 'words')).toBe('3 hr')
    expect(f.duration(90_000, 'words')).toBe('1 min 30 sec')
    expect(f.duration(Number.NaN, 'words')).toBe('—')
    expect(f.duration(3_723_000, 'clock')).toBe('1:02:03')
    expect(createFormat({ locale: 'de' }).duration(45_000_000, 'words')).toBe('12 Std. 30 Min.')
  })

  test('plural categories follow the locale', () => {
    expect(f.plural(1)).toBe('one')
    expect(f.plural(2)).toBe('other')
    expect(createFormat({ locale: 'de' }).plural(1)).toBe('one')
  })
})
