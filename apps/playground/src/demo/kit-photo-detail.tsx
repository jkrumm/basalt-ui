import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { StatCard } from 'basalt-ui/cards'
import { Sparkline } from 'basalt-ui/charts'
import { Facts } from 'basalt-ui/page'
import type { ReactElement } from 'react'
import { COLLECTION_LABELS, VERDICT_LABELS } from './kit-photos'
import type { Photo } from './kit-photos'

/** The label row under a photo's 14-day views trend. */
const VIEW_DAYS = [msg`14 days ago`, msg`7 days ago`, msg`Today`] as const

/**
 * One photo's detail, as every Kit surface shows it (the peek, the dock, the aside, a split pane and the photo's
 * own page): its properties as `Facts`, then its views as a card with the 14-day trend.
 */
export function PhotoDetail({ photo }: { photo: Photo }): ReactElement {
  const f = useFormat()
  const { t } = useLingui()
  const { title } = photo
  return (
    <div className="flex flex-col gap-4">
      <Facts
        rows={[
          { label: t`Collection`, value: t(COLLECTION_LABELS[photo.collection]) },
          { label: t`Verdict`, value: t(VERDICT_LABELS[photo.verdict]) },
          { label: t`Taken`, value: f.date(Date.parse(photo.taken)) },
          { label: t`Camera`, value: `${photo.camera}, ${photo.lens}` },
          {
            label: t`Exposure`,
            value: `${photo.aperture}, ${photo.shutter} s, ISO ${photo.iso}`,
          },
          { label: t`File`, value: `${photo.sizeMb} MB` },
        ]}
      />
      <StatCard
        title={t`Views`}
        subtitle={t`last 14 days`}
        value={photo.views}
        chart={(box) => (
          <Sparkline
            points={photo.perDay}
            height={box.height}
            axisLabels={[t(VIEW_DAYS[0]), t(VIEW_DAYS[1]), t(VIEW_DAYS[2])]}
            sentence={t`Views per day of ${title}, 14 days`}
          />
        )}
      />
    </div>
  )
}
