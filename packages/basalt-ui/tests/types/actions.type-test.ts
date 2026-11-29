// The one action shape and the chord checks, imported from the published entries: the package
// typecheck compiles this file, so an inference that widens to any or a check that stops refusing
// fails the gate.
import type { Action } from 'basalt-ui'
import { defineCommands } from 'basalt-ui/shell'
import { col } from 'basalt-ui/table'

type Invoice = { id: string; number: string; total: number }
const invoice = col<Invoice>()

// run(record) and enabled(record) take the row type from the column helper.
export const rowActions = invoice.actions([
  {
    id: 'archive',
    label: 'Archive',
    chord: 'Mod+Backspace',
    destructive: true,
    enabled: (row) => row.total > 0,
    run: (row) => void row.number.toUpperCase(),
  },
])

// The record is never any: a field the row lacks does not compile.
invoice.actions([
  // @ts-expect-error -- `nope` is not a field of Invoice
  { id: 'bad', label: 'Bad', run: (row) => row.nope },
])

// A row action may not take a chord the shell reserves.
invoice.actions([
  // @ts-expect-error -- Mod+K opens the palette
  { id: 'palette', label: 'Palette', chord: 'Mod+K', run: () => undefined },
])

// Two row actions of one table may not share a chord.
invoice.actions([
  // @ts-expect-error -- taken by "send"
  { id: 'archive', label: 'Archive', chord: 'Mod+E', run: () => undefined },
  // @ts-expect-error -- taken by "archive"
  { id: 'send', label: 'Send', chord: 'Mod+E', run: () => undefined },
])

// A card's action closes over its own record and takes none; run and href never go together.
export const open: Action = { id: 'open', label: 'Open', href: 'https://example.com/invoices' }
// @ts-expect-error -- an action runs a handler or opens a link, never both
export const both: Action = { id: 'x', label: 'X', href: '#x', run: () => undefined }

// defineCommands refuses a reserved chord, a global j or k, and two commands of one scope on one chord.
defineCommands({
  // @ts-expect-error -- Mod+B toggles the rail
  rail: { label: 'Rail', chord: 'Mod+B', run: () => undefined },
})
defineCommands({
  // @ts-expect-error -- a global j steps records on a record page
  down: { label: 'Down', chord: 'j', run: () => undefined },
})
defineCommands({
  // @ts-expect-error -- taken by "b"
  a: { label: 'A', chord: 'Mod+G', run: () => undefined },
  // @ts-expect-error -- taken by "a"
  b: { label: 'B', chord: 'Mod+G', run: () => undefined },
})

// Two areas may share a chord, and an area may take j.
export const scoped = defineCommands({
  runs: { label: 'Next run', chord: 'j', area: 'runs', run: () => undefined },
  jobs: { label: 'Next job', chord: 'j', area: 'jobs', run: () => undefined },
  gRuns: { label: 'Go', chord: 'Mod+G', area: 'runs', run: () => undefined },
  gJobs: { label: 'Go', chord: 'Mod+G', area: 'jobs', run: () => undefined },
})
