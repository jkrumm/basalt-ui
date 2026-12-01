/**
 * The objects of `/kit/states` that open a menu on a right click or a long press: the services a bar
 * list ranks, the runbooks a row list links and the service notes in tabs the reader closes. Each
 * declares real actions; Open, Open in new tab, Copy link and Copy value come from the part.
 */
import { useLingui } from '@lingui/react/macro'
import { BarList, RowList } from 'basalt-ui/cards'
import { ControlHome } from 'basalt-ui/controls'
import { navTarget } from 'basalt-ui/router'
import { linkOptions } from '@tanstack/react-router'
import type { BarListProps, RowListProps } from 'basalt-ui/cards'
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'basalt-ui/ui/tabs'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { DEPLOYS } from './deploys'
import type { Deploy } from './deploys'
import { OVERLAYS } from './overlays'

const latestOf = (service: string): Deploy | undefined => DEPLOYS.find((d) => d.service === service)

const openSteps = (service: string): void => {
  const deploy = latestOf(service)
  if (deploy !== undefined) OVERLAYS.open('deploy:steps', { deploy })
}

const SERVICES: readonly string[] = [...new Set(DEPLOYS.map((d) => d.service))]

const BY_SERVICE: BarListProps['items'] = SERVICES.map((service) => ({
  label: service,
  value: DEPLOYS.filter((d) => d.service === service).length,
  onClick: () => openSteps(service),
}))

export function DeployLists(): ReactElement {
  const { t } = useLingui()
  const [done, setDone] = useState('')
  const runbooks: RowListProps['items'] = [
    {
      label: t`Deploy runbook`,
      detail: t`Ship, watch, roll back`,
      href: navTarget(linkOptions({ to: '/kit/content' })),
    },
    {
      label: t`Incident notes`,
      detail: t`What failed and why`,
      href: navTarget(linkOptions({ to: '/ref/notes' })),
    },
  ]
  return (
    <>
      <BarList
        title={t`Deploys by service`}
        items={BY_SERVICE}
        actions={[
          {
            id: 'rollback',
            label: t`Roll back`,
            run: (row) => {
              const deploy = latestOf(row.label)
              if (deploy !== undefined) OVERLAYS.open('deploy:rollback', { deploy })
            },
          },
        ]}
      />
      <RowList
        title={t`Runbooks`}
        lines={2}
        items={runbooks}
        actions={[
          {
            id: 'review',
            label: t`Mark reviewed`,
            run: (row) => {
              const name = row.label
              setDone(t`${name} reviewed`)
            },
          },
        ]}
      />
      <output className="sr-only">{done}</output>
    </>
  )
}

/** The notes of the services the reader opened: tabs, closed one at a time or all but one. */
export function ServiceNotes(): ReactElement {
  const { t } = useLingui()
  const [open, setOpen] = useState<readonly string[]>(SERVICES.slice(0, 3))
  const close = (service: string): void => setOpen(open.filter((s) => s !== service))
  return (
    <ControlHome home="side-panel">
      {/* A close starts the strip again on its first open tab, so no closed tab stays picked. */}
      <Tabs key={open.join(' ')} defaultValue={open[0]}>
        <TabsList aria-label={t`Service notes`}>
          {open.map((service) => (
            <TabsTrigger
              key={service}
              value={service}
              actions={[
                {
                  id: 'close',
                  label: t`Close`,
                  enabled: () => open.length > 1,
                  run: () => close(service),
                },
              ]}
              onCloseOthers={open.length > 1 ? () => setOpen([service]) : undefined}
            >
              {service}
            </TabsTrigger>
          ))}
        </TabsList>
        {open.map((service) => {
          const count = DEPLOYS.filter((d) => d.service === service).length
          return (
            <TabsContent key={service} value={service}>
              <p className="m-0 text-sm text-muted-foreground">
                {t`${count} deploys of ${service} today.`}
              </p>
            </TabsContent>
          )
        })}
      </Tabs>
    </ControlHome>
  )
}
