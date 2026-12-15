import { bundleSource, reExportAll } from './check-budgets/ui-bundle'
for (const m of ['dialog', 'menu', 'combobox']) {
  const b = await bundleSource(reExportAll({ x: 'ui/' + m }))
  const ids = b.chunks.flatMap((c) => c.moduleIds)
  const base = ids.filter((id) => id.includes('@base-ui'))
  const baseBytes = b.chunks.flatMap((c) => c.moduleIds).length
  console.log(
    'EMIT',
    m,
    'base-ui modules:',
    base.length,
    base
      .slice(0, 6)
      .map((s) => s.split('@base-ui/react/')[1])
      .join(','),
    'ui-sdk modules:',
    ids.filter((id) => id.includes('@ui-sdk')).length,
    'of',
    baseBytes,
  )
}
