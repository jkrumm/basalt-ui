/**
 * The cursor sweep's measurements, run inside the page (Issue 3483). One function, `cursorFindings`, reads the
 * computed cursor of every element and returns one finding per defect; `cursor-sweep.layout.test.ts` runs it over
 * every page of the built playground (`playgroundPages()`) and over seeded offenders.
 *
 * Self-contained on purpose: Playwright serializes it into the page, so it closes over nothing.
 *
 * - `pointer-idle`: an element shows a pointer and its click does nothing: no activatable element around it, or the
 *   one around it is the selection already made (the selected tab, a checked radio, the current page, the pressed
 *   item of a single-choice segmented control), a label whose control is a text field, a summary that cannot toggle.
 * - `click-no-pointer`: an element carries a React click handler and shows neither a pointer, `not-allowed`, a text
 *   cursor nor a drag cursor. React delegates every handler to the root, so a listener is read off the element's
 *   React props (`__reactProps$`), where the debugging protocol would report the root only.
 */
export type CursorKind = 'pointer-idle' | 'click-no-pointer'
export type CursorFinding = { kind: CursorKind; where: string; detail: string }

export function cursorFindings(): CursorFinding[] {
  const found: CursorFinding[] = []
  const seen = new Set<string>()

  const describe = (el: Element): string => {
    const slot = el.getAttribute('data-slot')
    const role = el.getAttribute('role')
    const own =
      el.tagName.toLowerCase() +
      (slot === null ? '' : '[' + slot + ']') +
      (role === null ? '' : '{' + role + '}')
    const parent = el.parentElement
    const via =
      parent === null
        ? ''
        : parent.tagName.toLowerCase() +
          (parent.getAttribute('data-slot') === null
            ? ''
            : '[' + parent.getAttribute('data-slot') + ']') +
          ' > '
    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24)
    return via + own + (text === '' ? '' : ' "' + text + '"')
  }
  const report = (kind: CursorKind, el: Element, detail: string): void => {
    const where = describe(el)
    const key = kind + '|' + where + '|' + detail
    if (seen.has(key)) return
    seen.add(key)
    found.push({ kind, where, detail })
  }

  const hasClickHandler = (el: Element): boolean => {
    const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'))
    if (key === undefined) return false
    const props = (el as unknown as Record<string, { onClick?: unknown }>)[key]
    return typeof props?.onClick === 'function'
  }

  const ACTIVATABLE =
    "button, details > summary:first-of-type, select, a[href], [role='button'], [role='link'], " +
    "[role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio'], [role='option'], [role='tab'], " +
    "[role='checkbox'], [role='radio'], [role='switch'], [data-activatable], label, " +
    "input[type='checkbox'], input[type='radio'], input[type='button'], input[type='submit'], " +
    "input[type='reset'], input[type='file'], input[type='range'], summary"
  const actingAncestor = (el: Element): Element | null => {
    for (let node: Element | null = el; node !== null; node = node.parentElement) {
      if (node.matches(ACTIVATABLE) || hasClickHandler(node)) return node
    }
    return null
  }

  const READONLY_TOGGLE = ':is([role="checkbox"], [role="radio"], [role="switch"])[data-readonly]'

  /** Why a click on `target` would change nothing, or null when it acts. */
  const idleReason = (target: Element): string | null => {
    if (target.matches(READONLY_TOGGLE)) return 'a read-only toggle'
    if (target.matches("[role='tab'][aria-selected='true']")) return 'the selected tab'
    if (target.matches("[role='radio'][aria-checked='true'], input[type='radio']:checked"))
      return 'the checked radio'
    if (target.matches("[aria-current='page']")) return 'the link to the current page'
    if (
      target.closest("[data-slot='segmented']:not([data-multiple]) [aria-pressed='true']") ===
      target
    )
      return 'the pressed item of a single-choice segmented control'
    if (target.matches('summary') && !target.matches('details > summary:first-of-type'))
      return 'a summary that cannot toggle'
    if (target instanceof HTMLLabelElement) {
      const control = target.control
      if (control?.matches('button[data-readonly][data-name$="-trigger"]'))
        return 'the label of a read-only list trigger'
      // The toggle sits inside the label, or beside the hidden input the label names in a `Field`.
      const scope = control === null ? target : target.closest("[data-slot='field']")
      if (control?.matches(READONLY_TOGGLE) || scope?.querySelector(READONLY_TOGGLE))
        return 'the label of a read-only toggle'
      if (control instanceof HTMLInputElement) {
        if (control.type === 'checkbox' || control.type === 'file') return null
        if (control.type === 'radio') return control.checked ? 'the label of a checked radio' : null
        return 'the label of a ' + control.type + ' field'
      }
      if (control instanceof HTMLTextAreaElement) return 'the label of a textarea'
      if (control instanceof HTMLSelectElement) return 'the label of a select'
      if (
        control === null &&
        target.querySelector('button, [role="checkbox"], [role="switch"], [role="radio"]') !== null
      )
        return null
      if (control === null) return 'a label with no control'
    }
    return null
  }

  const OK_CLICK_CURSORS = new Set([
    'pointer',
    'not-allowed',
    'text',
    'grab',
    'grabbing',
    'progress',
    'wait',
    'col-resize',
    'row-resize',
    'ew-resize',
    'ns-resize',
    'zoom-in',
    'zoom-out',
    'crosshair',
    'move',
  ])

  const visible = (el: Element): boolean => {
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return false
    const style = getComputedStyle(el)
    return style.visibility !== 'hidden' && style.pointerEvents !== 'none'
  }

  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('[inert], [aria-hidden="true"]') !== null && !hasClickHandler(el)) continue
    const cursor = getComputedStyle(el).cursor
    if (cursor === 'pointer') {
      if (!visible(el)) continue
      const target = actingAncestor(el)
      if (target === null) {
        report('pointer-idle', el, 'a pointer with no click target around it')
        continue
      }
      const reason = idleReason(target)
      if (reason !== null) report('pointer-idle', el, 'a pointer on ' + reason)
      continue
    }
    if (OK_CLICK_CURSORS.has(cursor) || !hasClickHandler(el) || !visible(el)) continue
    if (
      el.matches(
        ':disabled, [aria-disabled="true"], [data-disabled], [data-readonly], [aria-readonly="true"]',
      )
    )
      continue
    if (idleReason(el) !== null) continue
    report('click-no-pointer', el, 'a click handler under a ' + cursor + ' cursor')
  }
  return found
}
