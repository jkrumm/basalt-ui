import { describe, expect, test } from 'bun:test'
import { speakTooltip, tooltipSentence } from './tooltip-said'

const readout = (name: string | null, text = ''): HTMLElement => {
  const el = document.createElement('div')
  el.className = 'tip'
  if (name !== null) el.setAttribute('aria-label', name)
  el.setAttribute('aria-live', 'polite')
  el.textContent = text
  return el
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

describe('tooltipSentence', () => {
  test('title, label and value are apart; an empty label or value leaves no stray colon', () => {
    expect(tooltipSentence(readout('Dec 15\nRounds: 537'))).toBe('Dec 15, Rounds: 537')
    expect(tooltipSentence(readout('Dec 15\n: 537\n1,691 points: '))).toBe(
      'Dec 15, 537, 1,691 points',
    )
  })

  test('a plain string readout speaks its text', () => {
    expect(tooltipSentence(readout(null, '537 rounds'))).toBe('537 rounds')
  })
})

describe('speakTooltip', () => {
  test('one region speaks for the readout, falls silent for a hidden one or a dialog, and goes with the host', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const stop = speakTooltip(container, '.tip', () => {})
    const region = container.querySelector('[data-basalt-chart-said]')
    expect(region?.getAttribute('aria-live')).toBe('polite')

    // Painted later, as the engine's delayed first paint does.
    const tip = readout('Dec 15\nRounds: 537')
    container.append(tip)
    await settle()
    expect(region?.textContent).toBe('Dec 15, Rounds: 537')
    expect(tip.hasAttribute('aria-live')).toBe(false)

    tip.setAttribute('hidden', '')
    await settle()
    expect(region?.textContent).toBe('')

    tip.removeAttribute('hidden')
    tip.setAttribute('role', 'dialog')
    await settle()
    expect(region?.textContent).toBe('')

    stop()
    expect(container.querySelector('[data-basalt-chart-said]')).toBeNull()
    container.remove()
  })
})
