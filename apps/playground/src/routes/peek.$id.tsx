import { msg } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { Facts, Page, PageBar, Section } from 'basalt-ui/page'
import { label } from '../demo/i18n'
import { recordOf } from '../demo/peek-records'

export const Route = createFileRoute('/peek/$id')({
  staticData: { title: label(msg`Peek`) },
  component: PeekRecordPage,
})

/** A record's own page: what the peek's `Open full page` link and a modifier click open. */
function PeekRecordPage() {
  const { t } = useLingui()
  const { id } = Route.useParams()
  const record = recordOf(id)
  return (
    <Page area="peek">
      <PageBar title={record?.title ?? t`Record ${id}`} />
      <Section title={t`Facts`}>
        {record === undefined ? (
          <p className="m-0 text-sm text-muted-foreground">
            <Trans>No such record.</Trans>
          </p>
        ) : (
          <Facts
            rows={[
              { label: t`State`, value: record.state },
              { label: t`Owner`, value: record.owner },
              { label: t`Note`, value: record.note },
            ]}
          />
        )}
      </Section>
    </Page>
  )
}
