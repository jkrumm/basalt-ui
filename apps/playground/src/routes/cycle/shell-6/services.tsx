import { navTarget } from 'basalt-ui/router'
import { msg } from '@lingui/core/macro'
import { i18n } from '@lingui/core'
import { createFileRoute, notFound, linkOptions } from '@tanstack/react-router'
import { z } from 'zod'
import { label } from '../../../demo/i18n'
import { ServicesPending } from '../../../cycle/shell-6/pending'
import { deploysQuery, servicesQuery } from '../../../queries/shell-6'
import { ServicesPage, services } from '../../../cycle/shell-6/services-page'

const SHOT = z.object({ 'shot-state': z.enum(['empty', 'loading', 'error']).optional() })

export const Route = createFileRoute('/cycle/shell-6/services')({
  staticData: { title: label(msg`Services`) },
  validateSearch: services.extend(SHOT),
  search: { middlewares: services.middlewares },
  loaderDeps: ({ search }) => ({ service: search.service, shot: search['shot-state'] }),
  loader: async ({ context, deps }) => {
    const dial = deps.shot === 'empty' || deps.shot === 'error' ? deps.shot : undefined
    const deploys = context.queryClient
      .query(deploysQuery(deps.service, dial))
      .catch((error: unknown) => {
        if (
          typeof error === 'object' &&
          error !== null &&
          'status' in error &&
          error.status === 404
        ) {
          const id = deps.service
          throw notFound({
            data: {
              message: i18n._(msg`No service has the id "${id}".`),
              link: {
                to: navTarget(linkOptions({ to: '/cycle/shell-6/services' })),
                label: i18n._(msg`Back to services`),
              },
            },
          })
        }
        throw error
      })
    const [list, rows] = await Promise.all([
      context.queryClient.query(servicesQuery(dial)),
      deploys,
    ])
    return { services: list, deploys: rows }
  },
  pendingComponent: ServicesPending,
  component: ServicesRoute,
})

function ServicesRoute() {
  const data = Route.useLoaderData()
  const shot = Route.useSearch({ select: (s) => s['shot-state'] })
  return <ServicesPage data={shot === 'loading' ? undefined : data} />
}
