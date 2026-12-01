/**
 * One use of every seam the contract names, one line each. `seams.test.ts` counts this file: a seam
 * the counter loses fails there. A new seam adds its use here with its row in `SEAMS`. Never built
 * or typechecked: oxlint parses it.
 */
import { DataPanel, StatCard } from 'basalt-ui/cards'
import { CartesianChart } from 'basalt-ui/charts'
import { defineControlKind, filterSlot } from 'basalt-ui/controls'
import { createAppForm } from 'basalt-ui/form'
import { field } from 'basalt-ui/router'
import { col } from 'basalt-ui/table'
import { DataTable } from 'basalt-ui/table'
import { CardBand } from 'basalt-ui/ui/card'
import { Tree } from 'basalt-ui/ui/tree'

const c = col<Row>()

export const cell = c.cell('spend', { value, text, render })

export const customField = field.composite(ownCodec)

export const slot = filterSlot.custom(handle, 'Range', renderRange)

export const kind = defineControlKind({ id: 'rating', render: renderRating })

export const form = createAppForm({ controls: { Rating } })

export const block = { kind: 'custom', id: 'tree', render: renderTree }

export const series = [{ mark: 'custom', key: 'trend', draw }]

export const marks = (
  <CartesianChart label="V" data={rows} x={x} series={series} marks={drawMarks} />
)

export const body = <DataPanel title="Own" body={() => <div className="own">own</div>} />

export const region = <StatCard title="Own" chart={() => <OwnRing />} />

export const row = (
  <Tree label="Files" items={files} itemLabel={name} itemChildren={kids} icon={glyphOf} />
)

export const handBuilt = <CardBand title="Own" />

export const shipped = <DataPanel title="Shipped" body={() => <DataTable table={table} />} />
