// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:saved-views
import { useControl } from 'basalt-ui'
import { Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, tableCodec, useDataTable, useTableViews } from 'basalt-ui/table'

type Run = { id: string; name: string; km: number }
const c = col<Run>()
const columns = [c.entity('name', { filter: 'text' }), c.number('km', { unit: 'km' })]

const runs = defineControls({
  id: 'runs-views',
  scope: 'page',
  fields: { table: field.composite(tableCodec(c.codec(columns))), view: field.string('') },
})

export function Runs({ data }: { data: readonly Run[] }) {
  const [applied, setApplied] = useControl(runs.field.view)
  const t = useDataTable({
    id: 'runs',
    // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
    label: 'Runs',
    columns,
    data,
    getRowId: (run) => run.id,
    mode: { kind: 'client' },
    state: runs.field.table,
  })
  const views = useTableViews(t, {
    view: {
      id: applied === '' ? undefined : applied,
      set: (id) => (id === undefined ? runs.field.view.clear() : setApplied(id)),
    },
  })
  return (
    <Page area="runs" fill>
      <PageBar
        tabs={views.tabs}
        search={views.search}
        controls={views.controls}
        settings={views.settings}
      />
      {views.chips}
      <DataTable table={t} />
      {views.panel}
    </Page>
  )
}
// #endregion

/** The recipe's store, for a page that renders the recipe to mount. */
export { runs }
