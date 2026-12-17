import { describe, expect, test } from 'bun:test'
import { RAIL_TIP_DELAY, railTipDelay } from './grid'

describe('railTipDelay', () => {
  test('quick beside the collapsed rail', () => {
    expect(railTipDelay({ collapsed: true, popupSide: 'right' })).toEqual({ delay: RAIL_TIP_DELAY })
    expect(railTipDelay({ collapsed: true })).toEqual({ delay: RAIL_TIP_DELAY })
  })

  test('the default elsewhere: expanded, or below the top layout', () => {
    expect(railTipDelay({ collapsed: false, popupSide: 'right' })).toEqual({})
    expect(railTipDelay({ collapsed: true, popupSide: 'bottom' })).toEqual({})
  })
})
