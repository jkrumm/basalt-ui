import type { ReactElement } from 'react'
import { SiteDataTable } from '../../../src/static'

/** A table with a text and a number column, as the `DataTable` MDX tag renders it with no island. */
export function Parts(): ReactElement {
  return (
    <SiteDataTable
      label="Releases"
      columns={[
        { key: 'version', label: 'Version' },
        { key: 'size', label: 'Size', kind: 'number' },
      ]}
      rows={[
        { version: '3.0', size: 71500 },
        { version: '3.1', size: 72900 },
      ]}
    />
  )
}

/** A versus page's facts: a row header, sentence cells that wrap, and a dated source under a claim. */
export function Facts(): ReactElement {
  return (
    <SiteDataTable
      label="Facts"
      columns={[
        { key: 'topic', label: 'Topic', rowHeader: true, wrap: true },
        { key: 'claim', label: 'What they say', wrap: true },
        { key: 'ours', label: 'Ours', wrap: true },
      ]}
      rows={[
        {
          topic: 'Players on the free plan',
          claim: {
            value: 'Free: up to 10 participants in the comparison table, 10 per room on the card.',
            source: {
              href: 'https://example.com/pricing',
              label: 'example.com/pricing',
              date: '2026-11-22',
              dateLabel: 'Read on',
            },
          },
          ours: '30 players per room.',
        },
      ]}
    />
  )
}
