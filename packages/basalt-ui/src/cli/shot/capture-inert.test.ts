import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'

import { focusKeysHost } from './capture'

/** happy-dom has no layout: every element counts as shown, as it would in a browser that renders it. */
const PATCH = !('checkVisibility' in Element.prototype)

function figure(html: string): HTMLElement {
  const root = document.createElement('figure')
  root.innerHTML = html
  document.body.append(root)
  return root
}

describe('focusKeysHost', () => {
  beforeAll(() => {
    if (PATCH)
      Object.defineProperty(Element.prototype, 'checkVisibility', {
        value: () => true,
        configurable: true,
        writable: true,
      })
  })
  afterAll(() => {
    if (PATCH) delete (Element.prototype as { checkVisibility?: unknown }).checkVisibility
  })
  afterEach(() => {
    document.body.replaceChildren()
  })

  test('an inert, aria-hidden picture holds no focus host, so its anchor is not-declared', () => {
    const root = figure(
      '<div inert aria-hidden="true"><svg data-chart-role="series" role="img" tabindex="0" aria-label="Revenue"></svg></div>',
    )
    expect(focusKeysHost(root)).toBeNull()
  })

  test('an aria-hidden row inside an otherwise visible anchor is skipped too', () => {
    const root = figure(
      '<table aria-hidden="true"><tbody><tr tabindex="0" role="row">x</tr></tbody></table>',
    )
    expect(focusKeysHost(root)).toBeNull()
  })

  test('a visible chart the page will not focus is no host, so its anchor is not-declared', () => {
    const root = figure('<svg data-chart-role="series" aria-label="Revenue"></svg>')
    // happy-dom takes focus on any element; a hidden box takes none, so the chart's focus is a no-op here.
    root.querySelector('svg')!.focus = () => undefined
    expect(focusKeysHost(root)).toBeNull()
  })

  test('a chart that will not take focus falls through to a focusable row in the anchor', () => {
    const root = figure(
      '<svg data-chart-role="a" aria-label="A"></svg><table><tbody><tr tabindex="0" role="row">x</tr></tbody></table>',
    )
    root.querySelector('svg')!.focus = () => undefined
    expect(focusKeysHost(root)?.host).toContain('row')
  })

  test('a visible host beside an inert one is the one focused', () => {
    const root = figure(
      '<div inert aria-hidden="true"><svg data-chart-role="a" aria-label="A"></svg></div><svg data-chart-role="b" aria-label="B"></svg>',
    )
    expect(focusKeysHost(root)?.host).toContain('"B"')
  })
})
