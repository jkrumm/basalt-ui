---
name: loader-suspense
use-when: a route loader fills the query cache, and the page reads it with useSuspenseQuery
---

`queryClient.query()` returns the promise the loader hands the router. It replaces the deprecated `ensureQueryData`, `prefetchQuery` and `fetchQuery`.
The page reads the same query with `useSuspenseQuery`, which finds the loader's data in the cache. Stale data still refetches in the background, as the query's options say.
The Suspense fallback is the same `ChartCard` frame with `phase="loading"`, so the card keeps its height.
The query is `src/queries/run-detail.ts`; the route generator declares the route in your app.

```tsx
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Suspense } from 'react'
import { ChartCard, MiniBars } from 'basalt-ui/charts'
import { runDetailQuery } from '../queries/run-detail'

export const Route = createFileRoute('/runs/$id')({
  // The loader fills the cache; useSuspenseQuery reads it without suspending.
  loader: ({ context: { queryClient }, params }) => queryClient.query(runDetailQuery(params.id)),
  component: RunPage,
})

function RunPage() {
  const { id } = Route.useParams()
  // The fallback is the same frame, with phase loading.
  return (
    <Suspense fallback={<ChartCard title="Run" phase="loading" />}>
      <RunCard id={id} />
    </Suspense>
  )
}

function RunCard({ id }: { id: string }) {
  const { data } = useSuspenseQuery(runDetailQuery(id))
  return (
    <ChartCard
      title={data.title}
      figure={{ value: data.splits.length, unit: 'splits' }}
      chart={(box) => (
        <MiniBars
          height={box.height}
          points={data.splits}
          sentence={`${data.title}: ${data.splits.length} split times`}
        />
      )}
    />
  )
}
```
