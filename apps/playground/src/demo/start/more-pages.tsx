/**
 * The pages the nav does not list, linked from the start page: the rebuilt references
 * (docs/v3/verdicts/reach-references.md) and the auth pages.
 */
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { Link, linkOptions } from '@tanstack/react-router'
import { Section } from 'basalt-ui/page'
import { buttonVariants } from 'basalt-ui/ui/button'
import type { ReactElement } from 'react'

const REFERENCE_BUILDS = [
  { link: linkOptions({ to: '/kit/reach/slo' }), label: msg`Reliability index` },
  { link: linkOptions({ to: '/kit/reach/campaigns' }), label: msg`Campaign performance` },
  { link: linkOptions({ to: '/kit/reach/service-visits' }), label: msg`Service visits` },
  { link: linkOptions({ to: '/kit/reach/product-kpis' }), label: msg`Product KPIs` },
  { link: linkOptions({ to: '/kit/reach/prospects' }), label: msg`Prospects` },
  { link: linkOptions({ to: '/kit/reach/inbound-leads' }), label: msg`Inbound leads` },
  { link: linkOptions({ to: '/kit/reach/floor-price' }), label: msg`Floor price` },
  { link: linkOptions({ to: '/kit/reach/job-tiles' }), label: msg`Job health tiles` },
  { link: linkOptions({ to: '/kit/reach/run-history' }), label: msg`Run history` },
  { link: linkOptions({ to: '/kit/reach/energy' }), label: msg`Energy` },
]

const ACCOUNT_PAGES = [
  { link: linkOptions({ to: '/sign-in' }), label: msg`Sign in` },
  { link: linkOptions({ to: '/register' }), label: msg`Register` },
]

type Entry = (typeof REFERENCE_BUILDS)[number] | (typeof ACCOUNT_PAGES)[number]

function Links({ entries }: { entries: readonly Entry[] }): ReactElement {
  const { t } = useLingui()
  return (
    <div className="flex flex-wrap gap-2">
      {entries.map((entry) => (
        <Link key={entry.link.to} {...entry.link} className={buttonVariants({ size: 'sm' })}>
          {t(entry.label)}
        </Link>
      ))}
    </div>
  )
}

export function MorePages(): ReactElement {
  const { t } = useLingui()
  return (
    <>
      <Section title={t`Rebuilt references`}>
        <Links entries={REFERENCE_BUILDS} />
      </Section>
      <Section title={t`Account pages`} summary={t`The demo signs in with demo and demo.`}>
        <Links entries={ACCOUNT_PAGES} />
      </Section>
    </>
  )
}
