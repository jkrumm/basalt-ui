import { SLOTS } from '../../ui/slots'

/**
 * Slots of the shipped primitive `name` the text never names as a string outside its own
 * `<name>Parts` list. Empty for a name basalt does not ship.
 */
export function droppedSlots(name: string, text: string): string[] {
  const slots = (SLOTS as Record<string, readonly string[]>)[name] ?? []
  const body = text.replace(/export const [A-Za-z]+Parts = \[[^\]]*\] as const/, '')
  return slots.filter((slot) => !body.includes(`'${slot}'`) && !body.includes(`"${slot}"`))
}
