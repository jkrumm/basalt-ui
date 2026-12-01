import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState, Page, PageBar } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { PhotoDetail } from '../../demo/kit-photo-detail'
import { photoOf } from '../../demo/kit-photos'

export const Route = createFileRoute('/kit/photos/$id')({
  staticData: { title: label(msg`Photo`) },
  component: PhotoPage,
})

/** A photo's own page: what the peek's `Open full page` and a modifier click on a photo link open. */
function PhotoPage(): ReactElement {
  const { t } = useLingui()
  const { id } = Route.useParams()
  const photo = photoOf(id)
  return (
    <Page area="kit-photo">
      <PageBar title={photo?.title ?? t(msg`Photo ${id}`)} />
      {photo === undefined ? (
        <EmptyState cause={t(msg`No photo has the id ${id}.`)} />
      ) : (
        <PhotoDetail photo={photo} />
      )}
    </Page>
  )
}
