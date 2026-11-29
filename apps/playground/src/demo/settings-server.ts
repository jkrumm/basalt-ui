/**
 * The stand-in server behind the Settings page's synced preferences: one row per person, with a
 * rev, latency on every call and a switch that refuses the next save. Its table is a `persisted`
 * store of its own, apart from the client's mirror, so a reload reads it back as a server would.
 */
import { persisted } from 'basalt-ui'
import type { SyncedTransport } from 'basalt-ui/data'
import { z } from 'zod'

export const Prefs = z.object({
  density: z.enum(['comfortable', 'compact']),
  language: z.enum(['en', 'de']),
  motion: z.boolean(),
  digest: z.boolean(),
  deployOk: z.boolean(),
  deployFailed: z.boolean(),
  mentions: z.boolean(),
  comments: z.boolean(),
  sso: z.boolean(),
})
export type Prefs = z.infer<typeof Prefs>

export const INITIAL: Prefs = {
  density: 'comfortable',
  language: 'en',
  motion: false,
  digest: true,
  deployOk: false,
  deployFailed: true,
  mentions: true,
  comments: false,
  sso: false,
}

const Row = z.object({ value: Prefs, rev: z.number() })
const table = persisted('stand-in-server:settings', {
  version: 1,
  initial: {},
  schema: z.record(z.string(), Row),
})

const later = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
let refusals = 0

/** The next change to an existing row answers 422, as a server that rejects the value would. */
export function refuseNextSave(): void {
  refusals = 1
}

/** The transport for one person: GET and PUT of the whole row. */
export function settingsTransport(owner: string): SyncedTransport<Prefs> {
  return {
    async load() {
      await later(200)
      const row = table.get()[owner]
      return { value: row?.value ?? null, rev: row === undefined ? null : String(row.rev) }
    },
    async save(patch, base) {
      await later(400)
      // The first device's seed (`base.rev` null) always lands: only a change is refused.
      if (refusals > 0 && base.rev !== null) {
        refusals -= 1
        throw Object.assign(new Error('The server refused the value.'), { status: 422 })
      }
      const rows = table.get()
      const rev = (rows[owner]?.rev ?? 0) + 1
      const value = Prefs.parse({ ...INITIAL, ...base.value, ...patch })
      table.set({ ...rows, [owner]: { value, rev } })
      return { value, rev: String(rev) }
    },
  }
}
