import { SLOTS } from '../../ui/slots'

const BY_MODULE = SLOTS as Record<string, readonly string[]>

/** A value re-export of a sibling primitive, as shipped (`./x`) and as ejected (`basalt-ui/ui/x`). */
const REEXPORT = /export\s*\{[^}]*\}\s*from\s*['"](?:\.\/|basalt-ui\/ui\/)([a-z0-9-]+)['"]/g

/**
 * Slots of the shipped primitive `name` the text never names as a string outside its own
 * `<name>Parts` list. A slot of a primitive the text re-exports is rendered there, so it is kept.
 * Empty for a name basalt does not ship.
 */
export function droppedSlots(name: string, text: string): string[] {
  const slots = BY_MODULE[name] ?? []
  const body = text.replace(/export const [A-Za-z]+Parts = \[[^\]]*\] as const/, '')
  const handedOn = new Set(
    [...body.matchAll(REEXPORT)].flatMap(([, module = '']) => BY_MODULE[module] ?? []),
  )
  return slots.filter(
    (slot) => !handedOn.has(slot) && !body.includes(`'${slot}'`) && !body.includes(`"${slot}"`),
  )
}
