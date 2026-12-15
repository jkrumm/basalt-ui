/**
 * The demo's two ties to basalt-ui.com: the brand mark and the link back in the header strip.
 */
import { cn } from 'basalt-ui/core/cn'
import type { GlobalAction } from 'basalt-ui/shell'
import { BASALT } from 'basalt-ui/tokens'
import { buttonVariants } from 'basalt-ui/ui/button'
import { ArrowLeft } from 'lucide-react'
import type { ReactElement } from 'react'
import { SITE } from './untranslated'

const SITE_URL = 'https://basalt-ui.com/'

/** The square basalt-ui.com's header draws (apps/marketing/src/layouts/Layout.astro): change both. */
export function BasaltMark({ className }: { className?: string }): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={cn(className, 'size-5')}>
      <rect width="20" height="20" rx="5" fill={BASALT.brandFill} />
    </svg>
  )
}

export const siteAction: GlobalAction = {
  id: 'site',
  kind: 'custom',
  label: SITE,
  mobile: 'bar',
  // A compact strip drops the arrow: with it, a page whose own header action is long overflows 320 px.
  render: ({ sizeClass }) => (
    <a href={SITE_URL} className={buttonVariants({ variant: 'primary', size: 'sm' })}>
      {sizeClass !== 'compact' && <ArrowLeft aria-hidden className="size-icon" />}
      {SITE}
    </a>
  ),
}
