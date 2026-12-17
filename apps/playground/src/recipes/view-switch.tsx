// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:view-switch
import { useControl } from 'basalt-ui'
import { ChainView } from 'basalt-ui/cards'
import { useChartFocus } from 'basalt-ui/charts'
import { Page, PageBar, Section } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
type Task = { id: string; title: string; done: boolean; waitsOn: readonly string[] }
const as = field.enum(['chain', 'nested', 'table'], 'chain')
const plan = defineControls({
  id: 'plan',
  scope: 'page',
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  fields: { as: as.labels({ chain: 'Chain', nested: 'Nested', table: 'Table' }) },
})
export function Plan({ tasks }: { tasks: readonly Task[] }) {
  const [view] = useControl(plan.field.as)
  const focus = useChartFocus(tasks, { announce: (t) => t.title })
  const table = useDataTable({
    id: 'plan-tasks',
    // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
    label: 'Tasks',
    // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
    columns: [col<Task>().entity('title', { header: 'Task', sub: (t) => t.id, subMono: true })],
    data: tasks,
    getRowId: (t) => t.id,
    mode: { kind: 'client' },
    ...(view === 'nested' && { nested: { parentOf: (t: Task) => t.waitsOn[0] } }),
  })
  return (
    <Page area="plan">
      {/* oxlint-disable-next-line react/jsx-no-literals, basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap */}
      <PageBar title="Plan" tabs={{ state: plan.field.as, label: 'Plan view' }} />
      {/* oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap */}
      <Section title={view === 'chain' ? 'What blocks what' : 'Tasks'}>
        {view === 'chain' ? (
          <ChainView
            // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
            label="Plan"
            nodes={tasks}
            getId={(t) => t.id}
            waitsOn={(t) => t.waitsOn}
            face={(t) => ({ title: t.title, sub: t.id, done: t.done })}
            focus={focus}
          />
        ) : (
          <DataTable table={table} focus={focus} />
        )}
      </Section>
    </Page>
  )
}
// #endregion

/** The recipe's store, for the routes that render it (`/kit/chain`) to mount. */
export { plan }
