import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { SLOTS, UI_SDK_PARTS } from '../../ui/slots'

/** The marks a module's source writes: its slots, or on UI SDK the part names it writes as `data-name`. */
const BY_MODULE: Record<string, readonly string[]> = {
  ...SLOTS,
  ...Object.fromEntries(
    Object.entries(UI_SDK_PARTS).map(([name, parts]) => [name, Object.keys(parts)]),
  ),
}

/** The attribute the source of `name` marks its parts with. */
export const markOf = (name: string): 'data-name' | 'data-slot' =>
  name in UI_SDK_PARTS ? 'data-name' : 'data-slot'

/** A value re-export of a sibling primitive, as shipped (`./x`) and as ejected (`basalt-ui/ui/x`). */
const REEXPORT = /export\s*\{[^}]*\}\s*from\s*['"](?:\.\/|basalt-ui\/ui\/)([a-z0-9-]+)['"]/g

/** An import or re-export of a core module, as shipped (`../core/x`) and as ejected (`basalt-ui/core/x`). */
const CORE_IMPORT =
  /\bfrom\s*['"](?:\.\.\/core\/|basalt-ui\/core\/)([a-z0-9-]+(?:\/[a-z0-9-]+)*)['"]/g

const DATA_SLOT = /(?<!\[)data-slot="([a-z0-9-]+)"/g

/** The `data-slot` literals a core module renders, read from its shipped source (the tarball ships `src/`). */
function coreSlots(pkgRoot: string, path: string): string[] {
  const file = join(pkgRoot, 'src', 'core', `${path}.tsx`)
  if (!existsSync(file)) return []
  return [...readFileSync(file, 'utf8').matchAll(DATA_SLOT)].map(([, slot = '']) => slot)
}

/**
 * Slots of the shipped primitive `name` the text never names as a string outside its own
 * `<name>Parts` list. A slot is handed on when the text re-exports a sibling primitive that renders it
 * (`select` and `NativeSelect`), or imports a core module that renders it (`card` and `card-band`).
 * Empty for a name basalt does not ship.
 */
export function droppedSlots(name: string, text: string, pkgRoot: string): string[] {
  const slots = BY_MODULE[name] ?? []
  const body = text.replace(/export const [A-Za-z]+Parts = (?:\[[^\]]*\]|\{[^}]*\}) as const/, '')
  const handedOn = new Set([
    ...[...body.matchAll(REEXPORT)].flatMap(([, module = '']) => BY_MODULE[module] ?? []),
    ...[...body.matchAll(CORE_IMPORT)].flatMap(([, path = '']) => coreSlots(pkgRoot, path)),
  ])
  return slots.filter(
    (slot) => !handedOn.has(slot) && !body.includes(`'${slot}'`) && !body.includes(`"${slot}"`),
  )
}
