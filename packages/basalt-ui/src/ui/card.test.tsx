import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Card, CardBand, CardLink, CardPhase, IconTile, Inset, cardParts } from './card'
import { HostTitleContext } from '../core/could-not-load'
import { infoHintParts } from './info-hint'

afterEach(cleanup)

const boom = (): never => {
  throw new Error('boom')
}

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

describe('card module', () => {
  test('renders with no provider; every part carries data-slot and cardParts lists them', async () => {
    const { container, findByRole } = render(
      <Card flush>
        <CardBand title="Revenue" info="Billed revenue." />
        <IconTile>i</IconTile>
        <Inset>x</Inset>
        <CardPhase>x</CardPhase>
        <CardLink href="https://example.com/4" label="Open 4" />
      </Card>,
    )
    // The band's definition glyph is the `info-hint` part, composed, once its chunk has loaded.
    await findByRole('button', { name: 'What Revenue means' })
    expect(slots(container).toSorted()).toEqual([...cardParts, ...infoHintParts].toSorted())
    expect(container.firstElementChild?.tagName).toBe('DIV')
  })

  test('wrap lets the band title take lines; the default stays one truncated line', () => {
    const { getByText, rerender } = render(<CardBand title="This page is out of date" />)
    expect(getByText('This page is out of date').className).toContain('truncate')
    rerender(<CardBand wrap title="This page is out of date" />)
    const title = getByText('This page is out of date')
    expect(title.className).not.toContain('truncate')
    expect(title.className).toContain('[overflow-wrap:anywhere]')
  })

  test('titleHref makes the band title the one link, named by the title', () => {
    const { getByRole } = render(
      <CardBand title="Fix the login redirect" titleHref="https://example.com/4" />,
    )
    const link = getByRole('link', { name: 'Fix the login redirect' })
    expect(link.getAttribute('href')).toBe('https://example.com/4')
    expect(link.parentElement?.tagName).toBe('H3')
    expect(link.className).toContain('truncate')
    expect(link.className).toContain('focus-ring')
    expect(link.className).toContain('pointer-coarse:py-3')
  })

  test('without titleHref the title is heading text, not a link', () => {
    const { getByText, queryByRole } = render(<CardBand title="Shipped" />)
    expect(getByText('Shipped').tagName).toBe('H3')
    expect(queryByRole('link')).toBeNull()
  })

  test('server render keeps the slot', () => {
    const html = renderToString(
      <Card>
        <CardBand title="x" info="y" />
        <IconTile>i</IconTile>
        <Inset>x</Inset>
        <CardPhase>x</CardPhase>
        <CardLink href="https://example.com/4" label="Open 4" />
      </Card>,
    )
    for (const part of cardParts) expect(html).toContain(`data-slot="${part}"`)
  })

  test('CardLink is one link named by its label, and the card holding it is positioned', () => {
    const { getByRole, container } = render(
      <Card flush>
        <CardLink href="https://example.com/4" label="Fix the login redirect" />
        <Inset>Fix the login redirect</Inset>
      </Card>,
    )
    const link = getByRole('link', { name: 'Fix the login redirect' })
    expect(link.getAttribute('href')).toBe('https://example.com/4')
    expect(link.className).toContain('absolute inset-0')
    expect(container.firstElementChild?.className).toContain('has-[[data-slot=card-link]]:relative')
    expect(container.firstElementChild?.className).toContain(
      'has-[[data-slot=card-link]]:hover:bg-accent',
    )
  })

  test('a link wrapped in a body row keeps the card radius on its ring', () => {
    const { getByRole } = render(
      <Card flush>
        <div>
          <CardLink href="https://example.com/4" label="Open 4" />
        </div>
      </Card>,
    )
    expect(getByRole('link').className).toContain('rounded-card')
    expect(getByRole('link').className).not.toContain('rounded-[inherit]')
  })

  test('flush drops the padding', () => {
    const { getByText } = render(
      <>
        <Card>padded</Card>
        <Card flush>flush</Card>
      </>,
    )
    expect(getByText('padded').className).toContain('p-(--basalt-card-edge)')
    expect(getByText('flush').className).toContain('p-0')
  })

  test('pane keeps the card fill and fills its box, with no radius and no ring', () => {
    const { getByText } = render(
      <>
        <Card>card</Card>
        <Card pane>pane</Card>
        <Card pane={null}>unset</Card>
      </>,
    )
    const classes = (text: string): string[] => getByText(text).className.split(' ')
    expect(classes('card')).toEqual(expect.arrayContaining(['rounded-card', 'shadow-card']))
    expect(classes('pane')).toEqual(expect.arrayContaining(['bg-card-face', 'h-full', 'min-h-0']))
    expect(classes('pane')).not.toContain('rounded-card')
    expect(classes('pane')).not.toContain('shadow-card')
    expect(classes('unset')).toEqual(expect.arrayContaining(['rounded-card', 'shadow-card']))
  })

  test('edge="compact" swaps the edge token at every width; the default keeps its two tiers', () => {
    const { getByText } = render(
      <>
        <Card>default</Card>
        <Card edge="compact">compact</Card>
      </>,
    )
    expect(getByText('default').className).toContain('@max-regular:[--basalt-card-edge:0.75rem]')
    expect(getByText('compact').className).toContain('[--basalt-card-edge:0.5rem]')
    expect(getByText('compact').className).not.toContain('--basalt-card-edge:1rem')
    expect(getByText('compact').className).not.toContain('--basalt-card-edge:0.75rem')
  })

  test('className merges and DOM props pass through', () => {
    const { getByLabelText } = render(
      <Card aria-label="Orders" className="col-span-2">
        x
      </Card>,
    )
    const el = getByLabelText('Orders')
    expect(el.className).toContain('col-span-2')
    expect(el.className).toContain('bg-card')
  })

  test('polymorphism goes through render and keeps the slot and classes', () => {
    const { container } = render(
      <Card render={<section />} aria-label="Orders">
        x
      </Card>,
    )
    const el = container.firstElementChild
    expect(el?.tagName).toBe('SECTION')
    expect(el?.getAttribute('data-slot')).toBe('card')
    expect(el?.className).toContain('bg-card')
  })

  test('the band renders icon, title, badge, subtitle facts and actions on one row', async () => {
    const Icon = (): string => 'ic'
    const { container, getByText, findByRole } = render(
      <CardBand
        icon={Icon}
        title="Shipped"
        badge={{ label: 'Live', tone: 'good', dot: true }}
        subtitle={['vs last week', '12 repos']}
        actions={[{ id: 'export', label: 'Export', run: () => undefined }]}
      />,
    )
    expect(container.querySelector('[data-slot="icon-tile"]')?.textContent).toBe('ic')
    expect(getByText('Shipped')).toBeTruthy()
    expect(container.querySelector('[data-slot="badge"]')?.textContent).toBe('Live')
    expect(getByText('vs last week')).toBeTruthy()
    expect(getByText('12 repos')).toBeTruthy()
    expect(await findByRole('button', { name: 'Export' })).toBeTruthy()
  })

  test('info draws the one info glyph over its panel, titled by the card', async () => {
    const { container, findByRole } = render(<CardBand title="Shipped" info="Merged PRs." />)
    const trigger = await findByRole('button', { name: 'What Shipped means' })
    const popover = container.querySelector('[popover]')
    expect(trigger.getAttribute('data-slot')).toBe('info-hint')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(popover?.id).not.toBe('')
    expect(trigger.getAttribute('popovertarget')).toBe(popover?.id ?? null)
    expect(popover?.getAttribute('popover')).toBe('auto')
    expect(popover?.getAttribute('data-title')).toBe('Shipped')
    expect(popover?.textContent).toBe('Merged PRs.')
  })

  test('no info, no glyph', () => {
    const { container } = render(<CardBand title="Shipped" />)
    expect(container.querySelector('[data-slot="info-hint"]')).toBeNull()
  })

  test('Inset takes the inset surface role', () => {
    const { container } = render(<Inset>x</Inset>)
    expect(container.firstElementChild?.getAttribute('data-surface')).toBe('inset')
  })
})

describe('CardPhase error arm', () => {
  test('a label names what failed: "Could not load <label>."', () => {
    const { getByRole } = render(
      <CardPhase phase={{ tag: 'error' }} label="Revenue">
        {() => 'x'}
      </CardPhase>,
    )
    expect(getByRole('alert').textContent).toContain('Could not load “Revenue”.')
  })

  test('two cards on one page name their own noun', () => {
    const { getAllByRole } = render(
      <>
        <CardPhase phase={{ tag: 'error' }} label="Revenue" height={72}>
          {() => 'x'}
        </CardPhase>
        <CardPhase phase={{ tag: 'error' }} label="Orders" height={72}>
          {() => 'x'}
        </CardPhase>
      </>,
    )
    const [first, second] = getAllByRole('alert')
    expect(first?.textContent).toContain('Could not load “Revenue”.')
    expect(second?.textContent).toContain('Could not load “Orders”.')
  })

  test('a blank label keeps the default words', () => {
    const plain = render(<CardPhase phase={{ tag: 'error' }}>{() => 'x'}</CardPhase>)
    const plainText = plain.getByRole('alert').textContent
    plain.unmount()
    const blank = render(
      <CardPhase phase={{ tag: 'error' }} label="   ">
        {() => 'x'}
      </CardPhase>,
    )
    expect(blank.getByRole('alert').textContent).toBe(plainText)
  })

  test('a blank label falls back to the enclosing title noun', () => {
    const { getByRole } = render(
      <HostTitleContext.Provider value="Practice record">
        <CardPhase phase={{ tag: 'error' }} label="  ">
          {() => 'x'}
        </CardPhase>
      </HostTitleContext.Provider>,
    )
    expect(getByRole('alert').textContent).toContain('Could not load “Practice record”.')
  })

  test('a 403 keeps its own words even with a label', () => {
    const plain = render(
      <CardPhase phase={{ tag: 'error', kind: 'forbidden' }}>{() => 'x'}</CardPhase>,
    )
    const plainText = plain.getByRole('alert').textContent
    plain.unmount()
    const labelled = render(
      <CardPhase phase={{ tag: 'error', kind: 'forbidden' }} label="Revenue">
        {() => 'x'}
      </CardPhase>,
    )
    expect(labelled.getByRole('alert').textContent).toBe(plainText)
  })

  test('the Retry line names a label-only card by its label', () => {
    const retry = (): void => undefined
    const { container } = render(
      <>
        <CardPhase phase={{ tag: 'error', retry }} label="the latest deploy">
          {() => 'x'}
        </CardPhase>
        <CardPhase phase={{ tag: 'error', retry }} label="the services">
          {() => 'x'}
        </CardPhase>
      </>,
    )
    expect(container.querySelector('[data-slot="retry-elsewhere"]')?.textContent).toBe(
      'Retry is on “the latest deploy”.',
    )
  })

  test('a throwing body names its noun in the error arm', () => {
    const { getByRole } = render(<CardPhase label="Revenue">{boom}</CardPhase>)
    expect(getByRole('alert').textContent).toContain('Could not load “Revenue”.')
  })
})
