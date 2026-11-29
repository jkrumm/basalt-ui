import type { ChartCsv } from './contract'

/** One CSV field: a date as ISO, a number as written, nothing as empty; quoted when it holds a comma, a quote or a line break. */
function field(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined) return ''
  const text =
    value instanceof Date
      ? value.toISOString()
      : typeof value === 'number'
        ? Number.isFinite(value)
          ? String(value)
          : ''
        : value
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** The file's text: the header row, then one row per datum, as long as the longest column. */
export function csvText({ columns }: ChartCsv): string {
  const length = Math.max(0, ...columns.map((c) => c.values.length))
  const head = columns.map((c) => field(c.label)).join(',')
  const rows = Array.from({ length }, (_, i) => columns.map((c) => field(c.values[i])).join(','))
  return [head, ...rows].join('\r\n')
}

/** Saves the CSV through a temporary link; the browser owns the download. */
export function downloadCsv(csv: ChartCsv): void {
  const url = URL.createObjectURL(new Blob([csvText(csv)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = csv.filename.endsWith('.csv') ? csv.filename : `${csv.filename}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
