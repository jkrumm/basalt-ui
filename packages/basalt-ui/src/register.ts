/**
 * Design seam — the augmentable BasaltRegister interface and the single Slot extractor.
 *
 * Re-exported from the root barrel '.' so `declare module 'basalt-ui'` augmentation works.
 * Imports nothing.
 */

// ── BasaltRegister + Slot ─────────────────────────────────────────────────────────────────────────

/**
 * The one augmentable seam — TanStack Router/Query's `interface Register {}` applied to the whole
 * app shape. Declaration-merge your truth ONCE per concern, in that concern's own file. Every slot
 * is optional and defaults to a never-keyed empty type; an app that augments nothing pays zero cost.
 * The slot read today is `notifications`. There is no series slot: a chart
 * series `key` is the data's own name, and its color is the pair from the app's series file.
 *
 * @example
 * // src/lib/notifications.ts — augment ONE slot in its own file, 3 lines:
 * declare module 'basalt-ui' {
 *   interface BasaltRegister { notifications: { deploy: { sha: string } } }
 * }
 */
export interface BasaltRegister {}

/**
 * Extract a slot or fall back to the NEVER-KEYED EMPTY OBJECT `{}`.
 *
 * WHY `{}` AND NOT `Record<string, never>`:
 * `keyof {}` is `never` (correct — an un-augmented slot has no keys).
 * `keyof Record<string, never>` is `string` — silent widening that would accept every string as a
 * 'legal' key (the TS footgun). The `{}` default is baked into this one place and locked by
 * fixture J.1 / J.2.
 *
 * `infer S extends Constraint` is a BOUND-CHECK, not a cast — an ill-typed augment falls through
 * to `{}` rather than poisoning the union. This ONE generic is the frozen mechanism every battery
 * slot instantiates against. The slot basalt reads today is `notifications` (core/notify.ts).
 *
 * **Indexed-access form, not a mapped-type structural match (C5 consolidation)** — this used to
 * read `BasaltRegister extends { [P in K]: infer S extends Constraint } ? S : {}`, which forces
 * TS to structurally match the WHOLE `BasaltRegister` interface (every augmented slot's VALUE
 * type, not just `K`'s) before it can answer "does slot `K` exist". That is the commands↔overlays
 * cycle argo's `lib/overlays.tsx` documents: `defineCommands`'s inferred type has to type-check a
 * command `run` body calling `overlays.open(…)`, which resolves `Slot<'overlays', …>` — and the
 * OLD form's whole-interface match ALSO had to resolve `BasaltRegister['commands']`
 * (`typeof COMMANDS`, the very type still being computed) to complete the match, because a
 * mapped-type pattern binds every property simultaneously. `K extends keyof BasaltRegister` only
 * needs the augmented KEY NAMES (available from declaration merging with no value-type checking
 * at all), and `BasaltRegister[K]` then touches ONLY that one slot's value — so resolving
 * `overlays` never has to resolve `commands` first, and a consumer can define both registries,
 * with one calling the other's imperative controller, in a SINGLE file. Behaviourally identical to
 * the old form for every existing augmentation (fixture J.1/J.2 pin the `{}` fallback); ONLY the
 * internal resolution path changed.
 */
export type Slot<K extends string, Constraint> = K extends keyof BasaltRegister
  ? BasaltRegister[K] extends Constraint
    ? BasaltRegister[K]
    : {}
  : {}
