/**
 * Where each pin label of `SiteTimeline` hangs: a row and a side, solved at render time for one strip
 * width. Positions grow with the strip and labels keep their size, so a layout without overlap at
 * that width stays without overlap on every wider one.
 */

/** A pin: its place on the axis (0 to 1) and the width of its label in rem. */
export type PinBox = { at: number; width: number }

/** A label's row (0 is nearest the axis lanes) and whether it hangs before its pin. */
export type PinPlace = { row: number; flip: boolean }

/** The search gives up past this many tries for one row count and takes one row more. */
const BUDGET = 20_000

type Placed = PinPlace & { x: number; from: number; to: number }

function fits(next: Placed, placed: readonly Placed[]): boolean {
  return placed.every((other) => {
    if (other.row === next.row) return next.to <= other.from || next.from >= other.to
    // The higher label's stem runs down through the lower one's row.
    const [low, high] = other.row < next.row ? [other, next] : [next, other]
    return high.x <= low.from || high.x >= low.to
  })
}

/** The stretch a label covers on a strip `strip` rem wide, with its stem at `x`. */
function extent(
  pin: PinBox,
  flip: boolean,
  strip: number,
): { x: number; from: number; to: number } {
  const x = pin.at * strip
  const from = flip ? x - pin.width : x
  return { x, from, to: from + pin.width }
}

function search(pins: readonly PinBox[], strip: number, rows: number): PinPlace[] | undefined {
  const placed: Placed[] = []
  let tries = 0
  const visit = (index: number): boolean => {
    const pin = pins[index]
    if (pin === undefined) return true
    for (let row = 0; row < rows; row++) {
      for (const flip of [false, true]) {
        if (tries++ > BUDGET) return false
        const next: Placed = { row, flip, ...extent(pin, flip, strip) }
        if (next.from < 0 || next.to > strip || !fits(next, placed)) continue
        placed.push(next)
        if (visit(index + 1)) return true
        placed.pop()
      }
    }
    return false
  }
  return visit(0) ? placed.map(({ row, flip }) => ({ row, flip })) : undefined
}

/**
 * How far below the lanes each label hangs, in rem, on the strip the places were solved for: one line
 * per row, more only under a label that overlaps it from a lower row and is taller than one line.
 */
export function pinOffsets(
  pins: readonly PinBox[],
  places: readonly PinPlace[],
  heights: readonly number[],
  strip: number,
  line: number,
): number[] {
  const spans = places.map(({ flip }, i) => extent(pins[i]!, flip, strip))
  const offsets: number[] = places.map(({ row }) => row * line)
  const byRow = places.map((_, i) => i).toSorted((a, b) => places[a]!.row - places[b]!.row)
  for (const i of byRow)
    for (const j of byRow) {
      const above = places[j]!.row < places[i]!.row
      if (above && spans[j]!.from < spans[i]!.to && spans[i]!.from < spans[j]!.to)
        offsets[i] = Math.max(offsets[i]!, offsets[j]! + heights[j]!)
    }
  return offsets
}

/** The fewest rows that hold every label on a strip `strip` rem wide, one place per pin in order. */
export function placePins(pins: readonly PinBox[], strip: number): PinPlace[] {
  for (let rows = 1; rows <= pins.length; rows++) {
    const places = search(pins, strip, rows)
    if (places !== undefined) return places
  }
  // Stems cannot all stay clear: a row each still keeps the labels apart.
  return pins.map((pin, row) => ({ row, flip: pin.at > 0.5 }))
}
