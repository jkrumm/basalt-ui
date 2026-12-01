/**
 * What `control-fills.layout.test.ts` measures in the page (Issue 3482). Both functions run in the
 * browser through `page.evaluate`, so each is self-contained: no import, no outer name.
 *
 * - `fill`: a form control, or a part drawn inside one, paints a background darker than the surface
 *   the control stands on (the nearest opaque ancestor of its outermost control box: a card, the page
 *   panel, a popover). Only a surface step counts, a contrast under 1.5 against that ground: an
 *   accent, ink or track fill is a mark, not a surface. In dark every such fill counts, a translucent
 *   one composited too; in light only an opaque one, since every ink wash darkens a near-white card.
 *   A part on top of such a mark fill (a checked radio's dot on its ink disc) is skipped.
 * - `outside`: a control box, its ring and outline included, passes the edge of a form section box or
 *   is cut by an ancestor that clips.
 */
export type ControlFinding = { kind: 'fill' | 'outside'; where: string; detail: string }

export type ControlReport = { controls: number; findings: ControlFinding[] }

export function controlFindings(): ControlReport {
  const CONTROL = [
    'input:not([type="hidden"])',
    'textarea',
    'select',
    'button',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="switch"]',
    '[role="slider"]',
    '[role="combobox"]',
    '[role="spinbutton"]',
    ...[
      'appearance-switcher',
      'autocomplete',
      'checkbox-matrix',
      'choice-card',
      'combobox',
      'file-upload',
      'input-addon',
      'number-field',
      'quick-picks',
      'segmented',
      'slider',
      'stepper',
      'swatch-picker',
      'tag-input',
    ].map((slot) => `[data-slot="${slot}"]`),
  ].join(',')

  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const paint = canvas.getContext('2d', { willReadFrequently: true })!
  /** The color the browser paints for these layers, bottom first. */
  const composite = (layers: readonly string[]): number[] => {
    paint.clearRect(0, 0, 1, 1)
    for (const layer of layers) {
      paint.fillStyle = layer
      paint.fillRect(0, 0, 1, 1)
    }
    return [...paint.getImageData(0, 0, 1, 1).data]
  }
  const alphaOf = (color: string): number => composite([color])[3]! / 255
  const luminance = (rgba: readonly number[]): number => {
    const [r, g, b] = rgba.slice(0, 3).map((channel) => {
      const c = channel / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const name = (el: Element): string => {
    const slot = el.getAttribute('data-slot')
    const own = slot ?? el.getAttribute('role') ?? el.tagName.toLowerCase()
    const host = el.parentElement?.closest('[data-slot]')?.getAttribute('data-slot')
    const row = el.closest('[id^="row-"]')?.id
    const text = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)
    return [row, host === undefined || host === null ? own : `${host} > ${own}`, text]
      .filter((part) => part !== undefined && part !== '')
      .join(' ')
  }
  const visible = (el: Element): boolean => {
    const box = el.getBoundingClientRect()
    if (box.width < 2 || box.height < 2) return false
    return el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  }

  const dark = getComputedStyle(document.documentElement).colorScheme.includes('dark')
  const scope = document.querySelector('main') ?? document.body
  const controls = [...scope.querySelectorAll(CONTROL)].filter(visible)
  const outermost = (el: Element): Element => {
    let top = el
    for (let at = el.parentElement; at !== null; at = at.parentElement)
      if (at.matches(CONTROL)) top = at
    return top
  }
  const findings: ControlFinding[] = []

  const parts = new Set<Element>()
  for (const control of controls) {
    parts.add(control)
    for (const child of control.querySelectorAll('*')) if (visible(child)) parts.add(child)
  }
  for (const part of parts) {
    const top = outermost(part)
    const under: string[] = []
    for (let at = top.parentElement; at !== null; at = at.parentElement) {
      const color = getComputedStyle(at).backgroundColor
      const alpha = alphaOf(color)
      if (alpha > 0) under.unshift(color)
      if (alpha === 1) break
    }
    const ground = composite(under)
    const between: string[] = []
    for (let at = part.parentElement; at !== null && top.contains(at); at = at.parentElement)
      between.unshift(getComputedStyle(at).backgroundColor)
    for (const pseudo of [null, '::before'] as const) {
      const style = getComputedStyle(part, pseudo)
      if (pseudo !== null && style.content === 'none') continue
      const own = style.backgroundColor
      const alpha = alphaOf(own)
      if (alpha === 0 || (!dark && alpha < 1)) continue
      const drawn = composite([...under, ...between, own])
      const a = luminance(drawn)
      const b = luminance(ground)
      // A part drawn on an accent or ink fill (a checked radio's dot on its ink disc) is a mark on a mark.
      const base = composite([...under, ...between])
      if (
        between.length > 0 &&
        (Math.max(luminance(base), b) + 0.05) / (Math.min(luminance(base), b) + 0.05) >= 1.5
      )
        continue
      if (a >= b - 0.001 || (b + 0.05) / (a + 0.05) >= 1.5) continue
      findings.push({
        kind: 'fill',
        where: `${name(part)}${pseudo ?? ''}`,
        detail: `rgb(${drawn.slice(0, 3).join(' ')}) on rgb(${ground.slice(0, 3).join(' ')})`,
      })
    }
  }

  /** How far a ring or an outline is drawn past the box. */
  const reach = (el: Element): number => {
    const style = getComputedStyle(el)
    let out =
      style.outlineStyle === 'none'
        ? 0
        : Math.max(0, parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset))
    for (const shadow of style.boxShadow.split(/,(?![^(]*\))/)) {
      if (shadow.includes('inset')) continue
      const lengths = [...shadow.replace(/[a-z-]+\([^)]*\)/g, '').matchAll(/(-?[\d.]+)px/g)].map(
        (m) => Number(m[1]),
      )
      const [x = 0, y = 0, blur = 0, spread = 0] = lengths
      if (
        x === 0 &&
        y === 0 &&
        blur === 0 &&
        alphaOf(shadow.replace(/( -?[\d.]+px)+/g, '').trim() || 'transparent') > 0
      )
        out = Math.max(out, spread)
    }
    return out
  }
  for (const control of controls) {
    const box = control.getBoundingClientRect()
    const out = reach(control)
    const left = box.left - out
    const right = box.right + out
    for (let at = control.parentElement; at !== null && at !== scope; at = at.parentElement) {
      const style = getComputedStyle(at)
      const section = at.getAttribute('data-slot') === 'form-section-box'
      // A box that scrolls sideways holds content wider than itself by design.
      if (at.scrollWidth > at.clientWidth + 1 && /auto|scroll/.test(style.overflowX)) break
      if (!section && style.overflowX === 'visible') continue
      const edge = at.getBoundingClientRect()
      const past = Math.max(edge.left - left, right - edge.right)
      if (past <= 0.5) continue
      findings.push({
        kind: 'outside',
        where: name(control),
        detail: `${past.toFixed(1)}px past ${at.getAttribute('data-slot') ?? at.tagName.toLowerCase()}`,
      })
      break
    }
  }
  return { controls: controls.length, findings }
}
