---
name: cursor-table
use-when: a server table pages with a cursor, keeps its filters in the URL and loads more rows
---

`useInfiniteQuery` feeds `useDataTable` with `mode: { kind: 'server', cursor }`. Pass a cursor, never a `rowCount`: a cursor table's pager is Load more.
The table's `phase` option takes the query result, so loading, empty and error come from it. Its `data` option takes the loaded rows, never `data ?? []`.
The query is `src/queries/issues.ts`: `infiniteQueryOptions` over the filters, one page per cursor.
The filters are URL fields, so a reload or a shared link keeps them.

```tsx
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
```
