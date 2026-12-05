/**
 * Start page, variant a: every stop of the tour as a live miniature of its own page. The miniature
 * is the page itself in an inert frame drawn at a desktop width and scaled down to the card, so it
 * is never out of date and follows the reader's scheme and language.
 */
import { useLingui } from '@lingui/react/macro'
import { Link, useRouter } from '@tanstack/react-router'
import { CardGrid } from 'basalt-ui/page'
import { Card } from 'basalt-ui/ui/card'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { resolveLabel, useLocale } from '../i18n'
import { NAV } from '../nav-model'
import { TOUR } from '../tour'

const STOPS = (NAV.sections.find((section) => section.id === 'tour')?.items ?? []).filter(
  (item) => item.id !== 'home',
)

/** How many pages load at once: each is a whole app, and all ten at once run Chrome out of requests. */
const AT_ONCE = 2

/** The page laid out at two and a half times the card's width, scaled back into it. */
function Miniature({
  src,
  title,
  onLoad,
}: {
  src: string | undefined
  title: string
  onLoad: () => void
}): ReactElement {
  return (
    <div aria-hidden className="aspect-16/10 w-full overflow-hidden bg-background">
      {src === undefined ? null : (
        <iframe
          src={src}
          title={title}
          onLoad={onLoad}
          inert
          tabIndex={-1}
          className="pointer-events-none block h-5/2 w-5/2 origin-top-left scale-40 border-0"
        />
      )}
    </div>
  )
}

export function StartGallery(): ReactElement {
  const { t } = useLingui()
  const locale = useLocale()
  const router = useRouter()
  const [loaded, setLoaded] = useState(0)
  return (
    <CardGrid min="regular">
      {STOPS.map((item, index) => {
        const stop = TOUR[item.id]
        const name = resolveLabel(item.label, locale)
        return (
          <Card key={item.id} flush render={<Link {...item.link} />}>
            <Miniature
              src={index < loaded + AT_ONCE ? router.buildLocation(item.link).href : undefined}
              title={name}
              onLoad={() => setLoaded((count) => count + 1)}
            />
            <div className="flex flex-col gap-1 border-t border-border p-3">
              <span className="text-sm font-medium text-foreground">{name}</span>
              <span className="text-sm text-muted-foreground">{stop && t(stop.line)}</span>
            </div>
          </Card>
        )
      })}
    </CardGrid>
  )
}
