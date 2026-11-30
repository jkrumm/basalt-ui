import { describe, expect, test } from 'bun:test'
import { csvText } from './csv'

describe('csvText', () => {
  test('writes the header row, then one row per datum, quoting where a field needs it', () => {
    const text = csvText({
      filename: 'floor',
      columns: [
        { label: 'Date', values: [new Date(Date.UTC(2026, 9, 1)), new Date(Date.UTC(2026, 9, 2))] },
        { label: 'Floor, ETH', values: [2.41, 2.5] },
        { label: 'Top "bid"', values: [null, 2.4] },
      ],
    })
    expect(
      csvText({
        filename: 'x',
        columns: [{ label: 'Name', values: ['=SUM(A1)', '-3', 'ok'] }],
      }).split('\r\n'),
    ).toEqual(['Name', "'=SUM(A1)", "'-3", 'ok'])
    expect(text.split('\r\n')).toEqual([
      'Date,"Floor, ETH","Top ""bid"""',
      '2026-10-01T00:00:00.000Z,2.41,',
      '2026-10-02T00:00:00.000Z,2.5,2.4',
    ])
  })
})
