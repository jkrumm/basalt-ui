// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:export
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
  // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
  return <Button onClick={save}>Export CSV</Button>
}
// #endregion
