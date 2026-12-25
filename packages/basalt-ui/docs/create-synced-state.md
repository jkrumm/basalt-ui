---
name: createSyncedState
use when: 'a preference object follows the person across devices and the server stores it whole or per field'
never when: 'the value is device-local (`persisted`), in the URL (`defineControls`), a form draft, or a record list (`optimistic` on a mutation)'
instead: [defineControls, optimistic]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# createSyncedState

A preference object the server stores per person and every device edits: the one home for a
setting that follows the person. `set` shows the value at once, writes a local mirror and saves
after `debounceMs` through one serial writer; a 409 or 412 loads, re-applies the unsent patch and
retries once; a failed save retries three times. Then, offline or with the server out of reach (a
fetch `TypeError` or `unwrap`'s `NetworkError`), `status` is `'offline'`, the value stays and goes
out when the network returns or the next load answers, and until it lands only a 4xx other than
408, 425 or 429 counts as an answer; on an error the server answered, `status`
is `'error'`, the fields roll back to the server's value and `retry()` sends them again until the
next `set` drops them.
A hidden tab flushes with `keepalive` when the value fits 64 KiB. A remote value replaces a field
only when nothing is pending, `editing()` is false and 2 s passed since that field's last edit.
An un-seeded server (`load` answers `value: null`) is seeded once from the mirror. An older
mirror envelope is carried by `migrate` or dropped. The mirror key starts `basalt:<owner>:`, so
`persisted.clearOwner` removes it at sign-out. A device with no mirror shows `initial` until the
load lands, unless a loader awaits `preload`. An edit not yet sent when the page crashes or
reloads is lost. Needs a client from `createQueryClient`.

## Signature

```ts
createSyncedState<T extends object>(o: SyncedStateOptions<T>): SyncedState<T>
  key: string  // Mirror key `basalt:<owner>:<key>`; the Query key and the mutation scope derive from it
  version: number  // Mirror envelope version
  schema: PersistedSchema<T>  // Validates the mirror and types the value: `T` is inferred from it alone
  migrate?: (old: unknown, from: number) => unknown  // Carries an older mirror envelope's value to this `version`; without it the older mirror is dropped
  initial: NoInfer<T>
  owner: () => string | null  // The signed-in person
  transport: SyncedTransport<T>
  freshness?: Freshness  // Default `'standard'`
  editing?: () => boolean  // True while a field of this state has focus: a remote value waits until it is false
  storage?: StorageLike  // Mirror backend
  debounceMs?: number
  returns SyncedState:
    useValue(): SyncedUse<T>
    field<K extends keyof T>(k: K): SyncedField<T[K]>
    preload(client: QueryClient): Promise<void>
```

`Freshness`, `SyncedTransport` import from `basalt-ui/data`: `import type { Freshness, SyncedTransport } from 'basalt-ui/data'`.

`PersistedSchema`, `StorageLike` import from `basalt-ui`: `import type { PersistedSchema, StorageLike } from 'basalt-ui'`.

## Example

```tsx
export const gymPrefs = createSyncedState({
  key: 'gym', version: 1, schema: GymPrefs, initial: { unit: 'kg', rest: 90 },
  owner: () => session.userId, freshness: { class: 'ticker', every: 5_000 },
  transport: {
    load: async () => {
      const row = unwrap(await api.gym.get())
      return { value: row.state, rev: row.updated_at }
    },
    save: async (patch, base, init) => {
      const row = unwrap(await api.gym.put({ ...base.value, ...patch }, init))
      return { value: row.state, rev: row.updated_at }
    },
  },
})
```
