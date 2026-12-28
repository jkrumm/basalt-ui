import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { inputAddonVariants } from './control-group'
import { NumberField, numberFieldParts, numberFieldVariants } from './number-field'
import { segmentedVariants } from './segmented'

afterEach(cleanup)

const textOf = (root: ParentNode): string =>
  root.querySelector<HTMLInputElement>('input[inputmode], input[type="text"]')?.value ?? ''

describe('number-field module', () => {
  test('renders with no provider; the root carries data-slot and numberFieldParts lists it', () => {
    const { container } = render(<NumberField aria-label="Qty" />)
    for (const slot of Object.values(numberFieldParts)) {
      expect(container.querySelector(`[data-slot="${slot}"]`)).not.toBeNull()
    }
  })

  test('the label names the text input, not the root', () => {
    const { getByLabelText } = render(<NumberField aria-label="Qty" />)
    expect(getByLabelText('Qty').tagName).toBe('INPUT')
  })

  test('de-DE renders 1.234,5 for 1234.5, the same string on the server and the client', () => {
    const node = <NumberField aria-label="Qty" locale="de-DE" defaultValue={1234.5} />
    const server = renderToString(node)
    expect(server).toContain('value="1.234,5"')
    expect(textOf(render(node).container)).toBe('1.234,5')
  })

  test('with no locale the text is English', () => {
    const { container } = render(<NumberField aria-label="Qty" defaultValue={1234.5} />)
    expect(textOf(container)).toBe('1,234.5')
  })

  test('format takes Intl options', () => {
    const { container } = render(
      <NumberField
        aria-label="Price"
        locale="de-DE"
        defaultValue={12.5}
        format={{ style: 'currency', currency: 'EUR' }}
      />,
    )
    expect(textOf(container)).toBe('12,50 €')
  })

  test('size drives the height', () => {
    const { container } = render(<NumberField aria-label="Qty" size="sm" />)
    expect(container.querySelector('[data-slot="number-input"]')?.className).toContain('h-6')
  })

  test('the text input spans the row border to border (24 px at sm, the same on a phone), steppers too', () => {
    const { getByLabelText, container } = render(<NumberField aria-label="Qty" />)
    expect(getByLabelText('Qty').className).toMatch(/(^| )-my-px( |$)/)
    expect(container.querySelector('[data-slot="number-input"]')?.className).toContain('h-ctl')
    expect(numberFieldVariants({ size: 'sm' })).not.toContain('pointer-coarse')
    expect(inputAddonVariants({ size: 'sm' })).not.toContain('pointer-coarse')
    // Its one coarse class sets how far the hit target reaches, never a height.
    expect(segmentedVariants({ size: 'sm' })).not.toMatch(
      /pointer-coarse:(?:min-|max-)?(?:h|size)-/,
    )
    expect(getByLabelText('Increase').className).toContain('after:-inset-y-px')
  })

  test('typing reports the parsed number in the locale', () => {
    const seen: (number | null)[] = []
    const { getByLabelText } = render(
      <NumberField aria-label="Qty" locale="de-DE" onValueChange={(next) => seen.push(next)} />,
    )
    fireEvent.change(getByLabelText('Qty'), { target: { value: '1.234,5' } })
    expect(seen.at(-1)).toBe(1234.5)
  })

  test('the buttons step the value', () => {
    const seen: (number | null)[] = []
    const { getByLabelText } = render(
      <NumberField aria-label="Qty" defaultValue={2} onValueChange={(next) => seen.push(next)} />,
    )
    fireEvent.click(getByLabelText('Increase'))
    expect(seen.at(-1)).toBe(3)
  })
  test('a typed decimal stays as typed, and snapOnStep rounds it to the grid', () => {
    const seen: (number | null)[] = []
    const { getByLabelText } = render(
      <>
        <NumberField aria-label="Free" onValueChange={(next) => seen.push(next)} />
        <NumberField aria-label="Snapped" snapOnStep step={5} />
      </>,
    )
    const free = getByLabelText('Free') as HTMLInputElement
    fireEvent.change(free, { target: { value: '1.5' } })
    fireEvent.focusOut(free)
    expect([free.value, seen.at(-1)]).toEqual(['1.5', 1.5])
    const snapped = getByLabelText('Snapped') as HTMLInputElement
    fireEvent.change(snapped, { target: { value: '7' } })
    fireEvent.focusOut(snapped)
    expect(snapped.value).toBe('5')
  })

  test('a value just inside the bound does not hold back the clamp of the next typed one', () => {
    const seen: (number | null)[] = []
    const { getByLabelText } = render(
      <NumberField
        aria-label="Near"
        max={10}
        defaultValue={9.9}
        onValueChange={(next) => seen.push(next)}
      />,
    )
    const near = getByLabelText('Near') as HTMLInputElement
    fireEvent.input(near, { target: { value: '120' } })
    fireEvent.focusOut(near)
    expect([near.value, seen.at(-1)]).toEqual(['10', 10])
  })

  test('a typed value out of range is clamped, however close the bound is', () => {
    const seen: (number | null)[] = []
    const { getByLabelText } = render(
      <NumberField
        aria-label="Share"
        format={{ style: 'percent' }}
        min={0}
        max={1}
        onValueChange={(next) => seen.push(next)}
      />,
    )
    const share = getByLabelText('Share') as HTMLInputElement
    for (const value of ['1', '15', '150']) fireEvent.input(share, { target: { value } })
    fireEvent.focusOut(share)
    expect([share.value, seen.at(-1)]).toEqual(['100%', 1])
  })
})
