// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:cursor-table
import { useInfiniteQuery } from '@tanstack/react-query'
import { useControl } from 'basalt-ui'
import { filters, filter } from 'basalt-ui/controls'
import { Page, PageBar } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { type Issue, issuesQuery } from '../queries/issues'

// URL fields: a reload or a shared link keeps the filters.
const deploys = defineControls({
  id: 'issues',
  scope: 'page',
  fields: { q: field.string(''), state: field.enum(['all', 'open', 'closed'], 'all') },
})

const c = col<Issue>()
const columns = [c.entity('title'), c.status('state', { options: ['open', 'closed'] })]

export function Issues() {
  const [q] = useControl(deploys.field.q)
  const [state] = useControl(deploys.field.state)
  const query = useInfiniteQuery(issuesQuery({ q, state }))
  const t = useDataTable({
    id: 'issues',
    // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
    label: 'Issues',
    columns,
    data: query.data?.pages.flatMap((page) => page.items),
    getRowId: (issue) => issue.id,
    phase: query,
    // A cursor, never a rowCount: "Load more" is the pager.
    mode: {
      kind: 'server',
      cursor: { hasNext: query.hasNextPage, fetchNext: () => void query.fetchNextPage() },
    },
  })
  return (
    <Page area="issues" fill>
      <PageBar
        controls={filters([
          filter(deploys.field.q, 'Search'),
          filter(deploys.field.state, 'State'),
        ])}
      />
      <DataTable table={t} />
    </Page>
  )
}
// #endregion
