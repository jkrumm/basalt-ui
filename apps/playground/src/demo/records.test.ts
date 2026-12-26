/**
 * The reference pages show one set of records: the mail, the order list and the assistant name the same
 * order, supplier and part.
 */
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useSeedTurns } from './ref-assistant'
import { ORDERS, PARTS, SUPPLIERS } from './ref-inventory'
import { CONVERSATIONS } from './ref-mail'
import { WordsProvider } from './words-provider'

afterEach(cleanup)

describe('the reference mail', () => {
  test('every order number newer than the list’s first order is that supplier’s order', () => {
    const first = ORDERS.map((o) => o.number).toSorted()[0]!
    const named = CONVERSATIONS.flatMap((c) => {
      const text = [c.subject, c.order ?? '', ...c.messages.map((m) => m.body)].join(' ')
      return [...new Set(text.match(/PO-\d{4}-\d{4}/g))]
        .filter((number) => number >= first)
        .map((number) => ({ number, supplierId: c.supplierId }))
    })
    expect(named.length).toBeGreaterThan(0)
    const listed = named.map(({ number }) => ({
      number,
      supplierId: ORDERS.find((o) => o.number === number)?.supplierId,
    }))
    expect(listed).toEqual(named)
  })
})

describe('the reference assistant', () => {
  const turns = () => renderHook(useSeedTurns, { wrapper: WordsProvider }).result.current

  test('the answer names each part’s supplier beside it', () => {
    const answer = turns()[1]!
      .parts.flatMap((p) => (p.type === 'text' ? [p.text] : []))
      .join('\n')
    const listed = PARTS.filter((part) => answer.includes(part.sku))
    expect(listed.length).toBeGreaterThan(0)
    for (const part of listed) {
      const row = answer.split('\n').find((line) => line.includes(part.sku))
      expect(row).toContain(part.supplier)
    }
  })

  test('the order holds only parts of the supplier it names', () => {
    const call = turns()
      .flatMap((turn) => turn.parts)
      .find((p) => p.type === 'tool-place_order')
    const { supplier, lines } = (call as { input: { supplier: string; lines: { sku: string }[] } })
      .input
    expect(SUPPLIERS.map((s) => s.id)).toContain(supplier)
    expect(lines.length).toBeGreaterThan(0)
    for (const { sku } of lines) expect(PARTS.find((p) => p.sku === sku)?.supplierId).toBe(supplier)
  })
})

describe('the mailed order dates', () => {
  const orderOf = (number: string) => ORDERS.find((o) => o.number === number)

  test("PO-2026-0142 is due 4 December and totals its 400 bearings at BR-2204's 3.90 EUR", () => {
    expect(orderOf('PO-2026-0142')?.due).toBe('2026-12-04')
    expect(orderOf('PO-2026-0142')?.total).toBe(1560)
  })

  test('PO-2026-0139 ships 15 December', () => {
    expect(orderOf('PO-2026-0139')?.due).toBe('2026-12-15')
  })

  test('PO-2026-0128 has an ETA of 18 December', () => {
    expect(orderOf('PO-2026-0128')?.due).toBe('2026-12-18')
  })
})

describe('the confirmed order past its quoted lead time', () => {
  test("PO-2026-0115 is due 20 November: its 6 November confirmation plus Nordlager's 14 days", () => {
    expect(ORDERS.find((o) => o.number === 'PO-2026-0115')?.due).toBe('2026-11-20')
  })
})
