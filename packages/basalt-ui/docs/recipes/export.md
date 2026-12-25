---
name: export
use-when: a table needs a CSV of its rows, because the table itself has no export
---

Export is the app's: the table ships no file format, so a CSV is a function over `t.table`, the read view of what the table shows.
`table.matched` holds every row matching the request, `table.columns` the visible columns in order with what each cell shows (`text`, an own cell's `text` included) and its raw `value`.
Quote a value that holds a comma, a quote or a line break (a lone CR too), and double the quotes inside it. A text cell starting with `=`, `+`, `-`, `@`, tab or CR gets a leading `'`, or a spreadsheet runs it as a formula.
A table that pages on the server exports from the server: send `state.request` to an endpoint that returns the whole match.
The page is never part of a request you export, and a selection of ids is a filter the endpoint takes.

```tsx
import type { DataTableInstance } from 'basalt-ui/table'
import { Button } from 'basalt-ui/ui/button'

type Run = { id: string; name: string; km: number }

const quote = (value: unknown, isNumber = false): string => {
  const text = String(value ?? '')
  // A spreadsheet runs these as a formula; a number's own minus sign stays.
  const safe = !isNumber && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** The rows the table matched and the columns it shows, each as its cell writes it: the file reads like the table. */
export function toCsv<T>({ table }: DataTableInstance<T>): string {
  const { columns, matched } = table
  const line = (row: T) =>
    columns.map((c) => quote(c.text(row), typeof c.value(row) === 'number')).join(',')
  return [columns.map((c) => quote(c.header)).join(','), ...matched.map(line)].join('\n')
}

export function ExportCsv({ table }: { table: DataTableInstance<Run> }) {
  const save = () => {
    const url = URL.createObjectURL(new Blob([toCsv(table)], { type: 'text/csv' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: 'runs.csv' })
    document.body.append(link) // some browsers download only from an attached link
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000) // and read the blob late
  }
  return <Button onClick={save}>Export CSV</Button>
}
```
