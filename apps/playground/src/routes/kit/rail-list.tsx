import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { ControlHome } from 'basalt-ui/controls'
import { Page, PageBar, Section } from 'basalt-ui/page'
import { Segmented } from 'basalt-ui/ui/segmented'
import { useRailView } from 'basalt-ui/shell'
import { useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { railListState } from '../../demo/rail-list-demo'

export const Route = createFileRoute('/kit/rail-list')({
  staticData: { title: label(msg`Rail list`) },
  // The followed row of the list: each row has its own address, so only that one reads as current.
  validateSearch: (search: Record<string, unknown>): { row?: string } =>
    typeof search['row'] === 'string' ? { row: search['row'] } : {},
  component: RailListPage,
})

/** While mounted, the rail is this page's own: folded until the reader opens it. */
function FoldedRail(): null {
  useRailView({ id: 'kit-rail-list', initial: 'collapsed' })
  return null
}

/** Reached from All pages: while it is open the root puts a `list` block in the rail. */
function RailListPage(): ReactElement {
  const { t } = useLingui()
  const { rows, signs } = useSyncExternalStore(
    railListState.subscribe,
    railListState.get,
    railListState.get,
  )
  const [folded, setFolded] = useState(false)
  return (
    <Page area="kit-rail-list">
      {folded && <FoldedRail />}
      <PageBar title={t`Rail list`} />
      <Section title={t`Rows`}>
        <ControlHome home="view-mode">
          <Segmented
            aria-label={t`Rows`}
            value={rows}
            onValueChange={(value) =>
              railListState.set({ rows: value === 'many' ? 'many' : 'few' })
            }
            options={[
              { value: 'few', label: '13' },
              { value: 'many', label: '50' },
            ]}
          />
        </ControlHome>
      </Section>
      <Section title={t`Signs`}>
        <ControlHome home="view-mode">
          <Segmented
            aria-label={t`Signs`}
            value={signs}
            onValueChange={(value) =>
              railListState.set({ signs: value === 'quiet' ? 'quiet' : 'mixed' })
            }
            options={[
              { value: 'mixed', label: t`Mixed` },
              { value: 'quiet', label: t`Quiet` },
            ]}
          />
        </ControlHome>
      </Section>
      <Section title={t`Rail on this page`}>
        <ControlHome home="view-mode">
          <Segmented
            aria-label={t`Rail on this page`}
            value={folded ? 'folded' : 'reader'}
            onValueChange={(value) => setFolded(value === 'folded')}
            options={[
              { value: 'reader', label: t`As you left it` },
              { value: 'folded', label: t`Folded` },
            ]}
          />
        </ControlHome>
      </Section>
    </Page>
  )
}
