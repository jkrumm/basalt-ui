/**
 * The read sites an app writes, one reader per handle kind: a routed field, a persisted value, a
 * synced state, a table's state, a panel's width and a peek. `handles.test.tsx` builds this file
 * twice, with babel-plugin-react-compiler on and off, and checks every reader follows a change.
 *
 * Each reader reads twice: through `useControl(handle)`, the way apps read, and through
 * `handle.useValue()`, the method itself. A read renamed back to `handle.use()` is a plain call to
 * the compiler: it caches the result, so the hook inside runs on the first render only. `ID` is
 * rewritten per build, so each build holds its own stores.
 */
import { useControl } from '../../src/core/use-control'
import { usePanelWidth } from '../../src/core/panel'
import { persisted } from '../../src/core/persisted'
import { createSyncedState } from '../../src/data/synced'
import { defineControls } from '../../src/router/controls/define'
import { field } from '../../src/router/controls/field'
import { usePeek } from '../../src/router/peek'
import { useTableState } from '../../src/table/core/state'

const ID = 'compiler-fixture'

export const store = defineControls({
  id: ID,
  scope: 'global',
  fields: { q: field.string('a'), peek: field.string('') },
})

export const rail = persisted(`${ID}:rail`, { version: 1, initial: 'a' })

export const width = persisted<number | null>(`${ID}:width`, { version: 1, initial: null })

type Prefs = { theme: string }
export const prefs = createSyncedState<Prefs>({
  key: ID,
  version: 1,
  schema: { '~standard': { validate: (value: unknown) => ({ value: value as Prefs }) } },
  initial: { theme: 'a' },
  owner: () => 'reader',
  transport: {
    load: async () => ({ value: { theme: 'a' }, rev: '0' }),
    save: async (patch) => ({ value: { theme: patch.theme ?? 'a' }, rev: '1' }),
  },
  debounceMs: 0,
})

const KINDS = { issue: '/issues/$id' } as const

export function RoutedRead() {
  const [viaHook] = useControl(store.field.q)
  const [viaMethod] = store.field.q.useValue()
  return <output data-kind="routed">{`${viaHook}|${viaMethod}`}</output>
}

export function PersistedRead() {
  const [viaHook] = useControl(rail)
  const [viaMethod] = rail.useValue()
  return <output data-kind="persisted">{`${viaHook}|${viaMethod}`}</output>
}

export function SyncedRead() {
  const { value, set } = useControl(prefs)
  const [viaField] = useControl(prefs.field('theme'))
  const viaMethod = prefs.useValue().value.theme
  return (
    <button type="button" data-kind="synced" onClick={() => set({ theme: 'b' })}>
      {`${value.theme}|${viaField}|${viaMethod}`}
    </button>
  )
}

export function TableRead() {
  const table = useTableState({ id: ID })
  return (
    <button
      type="button"
      data-kind="table"
      onClick={() => table.setRequest({ page: table.request.page + 1 })}
    >
      {table.request.page}
    </button>
  )
}

export function PanelRead() {
  const panel = usePanelWidth({ store: width, name: 'aside', min: 100 })
  return <output data-kind="panel">{panel.width ?? 'default'}</output>
}

export function PeekRead() {
  const peek = usePeek({ field: store.field.peek, kinds: KINDS })
  return <output data-kind="peek">{peek.open === null ? 'closed' : peek.open.id}</output>
}

/** The prop form: a part that takes `state={handle}` reads it through the hook. */
export function PropRead({ handle }: { handle: typeof store.field.q }) {
  const [value] = useControl(handle)
  return <output data-kind="prop">{value}</output>
}
