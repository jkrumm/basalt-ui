import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { ActionFoot, Facts, Page, Peek } from 'basalt-ui/page'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import type { Action } from 'basalt-ui/table'
import { useState } from 'react'
import type { ReactElement } from 'react'

type Change = { id: string; name: string; state: 'queued' | 'building' }

const CHANGES: readonly Change[] = [
  { id: '1', name: 'Mail settings', state: 'building' },
  { id: '2', name: 'Draft tabs', state: 'queued' },
]

const c = col<Change>()

/**
 * One list of acts, three doors: the row's "..." and right-click menu, the foot of the row's panel
 * and, through the table's live row actions, the command palette. An act that cannot be done now
 * stays, grey, with its reason; one carries a note and the sign of a sentence sent to a chat.
 */
function ActsPage(): ReactElement {
  const { t } = useLingui()
  const [open, setOpen] = useState<string>()
  const acts: readonly Action<Change>[] = [
    {
      id: 'build',
      label: t`Build it next`,
      chord: 'Mod+Shift+B',
      enabled: (change) => change.state === 'queued' || t`It is already being built`,
      run: () => undefined,
    },
    {
      id: 'write',
      label: t`Write to its agent`,
      note: () => t`20 min of work`,
      toChat: true,
      run: () => undefined,
    },
    { id: 'stop', label: t`Stop`, run: () => undefined },
  ]
  const table = useDataTable({
    id: 'kit-acts',
    label: t`Changes`,
    columns: [c.entity('name', { header: t`Change` }), c.actions(acts)],
    data: CHANGES,
    getRowId: (change) => change.id,
    mode: { kind: 'client' },
    onRowActivate: (change) => setOpen(change.id),
    ...(open !== undefined && { activeRowId: open }),
  })
  const shown = CHANGES.find((change) => change.id === open)
  return (
    <Page area="kit-acts">
      <DataTable table={table} />
      {shown !== undefined && (
        <Peek
          title={shown.name}
          onClose={() => setOpen(undefined)}
          footer={<ActionFoot actions={acts} record={shown} />}
        >
          <Facts
            rows={[{ label: t`State`, value: shown.state === 'queued' ? t`Queued` : t`Building` }]}
          />
        </Peek>
      )}
    </Page>
  )
}

export const Route = createFileRoute('/kit/acts')({ component: ActsPage })
