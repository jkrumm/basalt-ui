// The playground declares the loader-suspense recipe's file route the way the route generator would
// declare it in an app that has it.
import type { AnyRoute } from '@tanstack/react-router'

declare module '@tanstack/react-router' {
  interface FileRoutesByPath {
    '/runs/$id': {
      id: '/runs/$id'
      path: '/runs/$id'
      fullPath: '/runs/$id'
      preLoaderRoute: AnyRoute
      parentRoute: AnyRoute
    }
  }
}
