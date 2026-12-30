/** Which photos are selected, and the one a range starts from. */
export type PhotoSelection = {
  readonly ids: ReadonlySet<string>
  readonly anchor: string | null
}

/**
 * The selection after a click on `id`. Plain selects it alone; `toggle` adds or removes it; `range`
 * selects from the anchor to it in `order` and keeps the anchor, added to the selection with `toggle`.
 * Without an anchor in `order`, a range is a plain click.
 *
 * @useWhen a grid selects photos by click, Ctrl or Cmd click and Shift click.
 * @neverWhen rows of a table are selected (`useDataTable` holds that).
 * @instead useDataTable
 *
 * @example
 * setSelection((s) => pick(s, order, id, { range: event.shiftKey, toggle: event.metaKey }))
 */
export function pick(
  selection: PhotoSelection,
  order: readonly string[],
  id: string,
  modifiers: { readonly range: boolean; readonly toggle: boolean },
): PhotoSelection {
  const { range, toggle } = modifiers
  if (range && selection.anchor !== null) {
    const from = order.indexOf(selection.anchor)
    const to = order.indexOf(id)
    if (from >= 0 && to >= 0) {
      const ids = new Set(toggle ? selection.ids : [])
      for (const each of order.slice(Math.min(from, to), Math.max(from, to) + 1)) ids.add(each)
      return { ids, anchor: selection.anchor }
    }
  }
  if (toggle && !range) {
    const ids = new Set(selection.ids)
    if (!ids.delete(id)) ids.add(id)
    return { ids, anchor: id }
  }
  return { ids: new Set([id]), anchor: id }
}
