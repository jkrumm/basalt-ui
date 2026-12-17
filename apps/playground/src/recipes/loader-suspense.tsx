// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:loader-suspense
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
    // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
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
          // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
          sentence={`${data.title}: ${data.splits.length} split times`}
        />
      )}
    />
  )
}
// #endregion
