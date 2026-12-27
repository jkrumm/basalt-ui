// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:card-regions
import { useQuery } from '@tanstack/react-query'
import { CardFigure, CardFooter, CardStrip, CardTabs, DataPanel, frameTabs } from 'basalt-ui/cards'
import { filter } from 'basalt-ui/controls'
import { Card, CardBand, CardPhase, Inset } from 'basalt-ui/ui/card'
import { deployFilters, deploysQuery } from '../queries/deploys'

const tabs = frameTabs(filter(deployFilters.field.state, 'State'))
const strip = [
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { label: 'Failed', value: 1 },
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  { label: 'Running', value: 1 },
] as const

// The head with facts and an action, counted tabs, a strip, the body and the footer.
export function DeployPanel() {
  const query = useQuery(deploysQuery)
  // A figure derived from rows exists only once the rows do.
  const count = query.data === undefined ? undefined : `${query.data.length} deploys`
  return (
    <DataPanel
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Deploys"
      // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
      subtitle={['production', 'last 24 h']}
      // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
      actions={[{ id: 'export', label: 'Export', run: () => undefined }]}
      phase={query}
      tabs={tabs}
      strip={strip}
      // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
      footer={{ line: ['All lanes'], end: { label: 'Updated', value: '14:20' } }}
      bodySize={{ rows: 4 }}
      body={() => <p>{count}</p>}
    />
  )
}

// The same parts by hand: a band, an inset, the body and the footer.
export function QueuePanel() {
  const query = useQuery(deploysQuery)
  return (
    <Card>
      {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
      <CardBand title="Queue" subtitle="3 lanes" />
      <CardPhase phase={query} height={200}>
        <Inset>
          {/* oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap */}
          <CardFigure figure={{ label: 'Waiting', value: 12 }} />
          <CardTabs tabs={tabs} />
          <CardStrip stats={strip} />
        </Inset>
      </CardPhase>
      <CardFooter footer={{ line: ['Oldest 14 min'] }} />
    </Card>
  )
}
// #endregion
