/**
 * Compile-time proof (rc-foundation-state): the value type of `createSyncedState` comes from the
 * schema alone, with no type argument at the call site, and flows unchanged to `useValue()`, `field(k)`,
 * a `FormField` control and the transport's `save`. Assignment with no cast proves a valid shape,
 * `@ts-expect-error` an invalid one; `tsc --noEmit` checks both.
 */
import { describe, expect, test } from 'bun:test'
import { z } from 'zod'
import type { ControlSource } from '../controls/form-field'
import { createSyncedState } from './synced'

const Prefs = z.object({
  density: z.enum(['comfortable', 'compact']),
  rest: z.number(),
})

type Prefs = z.infer<typeof Prefs>

// A transport defined apart from the call names its types once, from the schema.
const transport = {
  load: async () => ({ value: null, rev: null }),
  save: async (patch: Partial<Prefs>, base: { value: Prefs | null }) => ({
    value: Prefs.parse({ ...base.value, ...patch }),
    rev: '1',
  }),
}

export const prefs = createSyncedState({
  key: 'type-guard',
  version: 1,
  schema: Prefs,
  initial: { density: 'comfortable', rest: 90 },
  owner: () => null,
  transport,
})

// The field's value is the schema's enum, not `string`.
export const density: ControlSource<'comfortable' | 'compact'> = prefs.field('density')
export const rest: ControlSource<number> = prefs.field('rest')

export const inferredTransport = createSyncedState({
  key: 'type-guard-inline',
  version: 1,
  schema: Prefs,
  initial: { density: 'comfortable', rest: 90 },
  owner: () => null,
  transport: {
    load: async () => ({ value: null, rev: null }),
    save: async (patch, base) => {
      // @ts-expect-error `patch.rest` is a number from the schema, never a string
      const text: string | undefined = patch.rest
      void text
      // The transport parses what the server answers; the schema's parse gives the value type.
      return { value: Prefs.parse({ ...base.value, ...patch }), rev: '1' }
    },
  },
})

export const wrongInitial = createSyncedState({
  key: 'type-guard-initial',
  version: 1,
  schema: Prefs,
  // @ts-expect-error `initial` is checked against the schema, it does not widen the value type
  initial: { density: 'roomy', rest: 90 },
  owner: () => null,
  transport,
})

// @ts-expect-error a key the schema does not name is no field
export const unknownField = prefs.field('theme')

// @ts-expect-error a field of the enum does not take a control of another value type
export const wrongControl: ControlSource<string> = prefs.field('rest')

describe('createSyncedState (type-guard)', () => {
  test('is a compile-time fixture: see the @ts-expect-error directives above', () => {
    expect(typeof prefs.useValue).toBe('function')
    expect(typeof inferredTransport.preload).toBe('function')
    expect(typeof wrongInitial.field).toBe('function')
    expect(density).toBe(prefs.field('density'))
    expect(rest).toBe(prefs.field('rest'))
    expect(unknownField).toBeDefined()
    expect(wrongControl).toBeDefined()
  })
})
