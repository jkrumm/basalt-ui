import { describe, expect, test } from 'bun:test'
import { checkPrimitive } from '../../../src/ui/primitive.contract'
import * as noSlot from './fixtures/no-slot'
import * as random from './fixtures/random'
import * as straySlot from './fixtures/stray-slot'
import * as uiSdkRule from './fixtures/ui-sdk-rule'

describe('primitive contract offenders', () => {
  test('a part without data-slot fails', async () => {
    const violations = await checkPrimitive({
      name: 'no-slot',
      exports: noSlot,
      slots: ['no-slot'],
    })
    expect(violations.join('\n')).toContain('renders no element with data-slot="no-slot"')
  })

  test('a Math.random() render fails the hydration control', async () => {
    const violations = await checkPrimitive({ name: 'random', exports: random, slots: ['random'] })
    expect(violations.join('\n')).toContain('recoverable hydration error')
  })

  test('a slot missing from SLOTS fails', async () => {
    const violations = await checkPrimitive({ name: 'random', exports: random, slots: [] })
    expect(violations.join('\n')).toContain('not listed in SLOTS')
  })

  test('a data-slot no SLOTS entry lists, and a listed slot with no export, fail', async () => {
    const violations = await checkPrimitive({
      name: 'stray-slot',
      exports: straySlot,
      slots: ['stray-slot', 'gone'],
    })
    expect(violations).toEqual([
      'stray-slot: SLOTS lists "gone", not exported',
      'stray-slot: writes data-slot "stray", not listed in SLOTS.stray-slot',
    ])
  })

  describe('a module on UI SDK', () => {
    const check = (parts: Record<string, string>, slots: string[]): Promise<string[]> =>
      checkPrimitive({
        name: 'ui-sdk-rule',
        exports: { ...uiSdkRule, uiSdkRuleParts: parts },
        slots,
      })

    test('conforms with its name in data-name and the slot UI SDK gives it in SLOTS', async () => {
      expect(await check(uiSdkRule.uiSdkRuleParts, ['separator'])).toEqual([])
    })

    test('a wrong slot fails, and so does one SLOTS does not list', async () => {
      expect(await check({ 'ui-sdk-rule': 'rule' }, ['rule'])).toEqual([
        'ui-sdk-rule.UiSdkRule: its data-slot is "separator", not "rule"',
      ])
      expect(await check(uiSdkRule.uiSdkRuleParts, [])).toEqual([
        'ui-sdk-rule.UiSdkRule: data-slot "separator" is not listed in SLOTS.ui-sdk-rule',
      ])
    })

    test('a part with no data-name fails', async () => {
      const violations = await checkPrimitive({
        name: 'no-slot',
        exports: { NoSlot: noSlot.NoSlot, noSlotParts: { 'no-slot': 'separator' } },
        slots: ['separator'],
      })
      expect(violations).toEqual(['no-slot.NoSlot: renders no element with data-name="no-slot"'])
    })
  })
})
