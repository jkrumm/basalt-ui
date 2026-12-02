/**
 * The start page: `/` under the `_app` layout, the page the nav's Home item opens. Replace the
 * body with the app's first page; a page returns `Page` as its root and `PageBar` names it once.
 * Its words are messages (`t` from Lingui's React macro), extracted into `src/locales` by `lingui extract`.
 *
 * Scaffold written by `basalt-ui init --locales` to `src/routes/_app/index.tsx`. This file is yours — `basalt-ui sync` will not overwrite it.
 */
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState, Page, PageBar } from 'basalt-ui/page'

export const Route = createFileRoute('/_app/')({
  component: StartPage,
})

function StartPage() {
  const { t } = useLingui()
  return (
    <Page>
      <PageBar title={t`Home`} />
      <EmptyState
        title={t`Nothing here yet`}
        cause={t`This is the start page: edit src/routes/_app/index.tsx.`}
      />
    </Page>
  )
}
