# State

Where a value lives, decided in this order. Props are in the generated docs: [externalField](node_modules/basalt-ui/docs/external-field.md), [defineControls](node_modules/basalt-ui/docs/define-controls.md); the lane law is `basalt-state.md`.

## Where the value lives

One home per kind of state; take the first row that fits.

| The value                                                                      | Home                                                                                                                                                       | Survives                                              | Shared with                                            |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------ |
| A link should reproduce it: a filter, a range, a tab, a selection              | a URL field of the page's `defineControls` store ([define-controls](node_modules/basalt-ui/docs/define-controls.md))                                       | the URL, Back, a shared link                          | whoever opens the link                                 |
| Only this device keeps it: a rail state, a density, an unfinished draft        | `persisted(key, { version, initial, schema, migrate })` ([persisted](node_modules/basalt-ui/docs/persisted.md))                                            | a reload, on this device                              | other tabs, through the storage event                  |
| The person keeps it on every device: a unit, a language, a notification switch | `createSyncedState` with a transport ([create-synced-state](node_modules/basalt-ui/docs/create-synced-state.md))                                           | a reload, a new device, offline edits until reconnect | other tabs at once, other devices on focus or a ticker |
| Records the server owns: runs, invoices, a list                                | a `liveQuery` read and a mutation; `optimistic` to show a save before the server answers ([optimistic](node_modules/basalt-ui/docs/recipes/optimistic.md)) | the Query cache, refetched                            | every client that reads the key                        |

- Live client state another module owns (a timer, a Zustand slice, a selection) is none of these: [externalField](node_modules/basalt-ui/docs/external-field.md) binds it as a handle; the recipe is [memory-state](node_modules/basalt-ui/docs/recipes/memory-state.md).
- A server value is a query, not state. Server data and a draft of it stay separate.
- A synced page shows its `status`: `saving`, `saved`, `offline`, and `error` with a Retry action bound to `retry()`; a refused save has already rolled the fields back to the server value.
- Sign-out sets `owner()` to `null`, calls `persisted.clearOwner(id)` (the synced mirror is `basalt:<owner>:<key>`) and `queryClient.clear()`.
- A changed stored shape bumps `version` and passes `migrate`, for `persisted` and `createSyncedState` alike; without `migrate` the old value is dropped.
- `persisted.setStorage` swaps the backend of every `persisted` store, basalt's own included (a file, a desktop or extension store, preloaded before the first render). It has no rev, status or retry, so last write wins: a setting the person keeps across devices is `createSyncedState`.

## Page state against global memory

- Page state belongs to the page store and resets when the page is left. Global memory is a device preference that outlives the page; it is a preference, not a link.
- A remembered value rides on the nav target and resolves at click time, so Back never re-applies today's preference and a deep link wins. The recipe is `docs/recipes/remembered-values.md`.
- An override on a card names its source: the cue and the reset action come from the renderer, so a local value shows itself.

## Persisted or URL

- Ask "would I send this to a colleague?" Yes is the URL; no is `persisted`.
- A control reads and writes through its handle only, so one field can move lane without a rewrite. An external store handle has no lane and never reaches the URL or storage.

## Server rendering

- The server renders `initial`; a stored value shows after hydration. Create a store per request and keep it in router context, with the store off the module scope.

not guarded:

- Never write `localStorage` or `window.location` directly; a raw key escapes the envelope, the version and `clearOwner`.
- Never read storage inside `validateSearch`; a link must stay reproducible.
- Never keep a filter in `useState`; a reload loses it and a link cannot carry it.
