/**
 * Area: provider — what the v3 `BasaltProvider` costs a consumer's first paint, and the modules its
 * closure must not reach. The 2.x provider's rows left with `src/provider`.
 */
import { gate } from '../lib'
import type { RowDef } from '../lib'
import { measureIsland, measureProviderV3 } from '../provider-v3'

const PROVIDER_V3_LABEL =
  'v3 provider skeleton alone, no router (src/core/provider), gzip B minus base0, peers bundled'
// The provider alone: no router, no `link`, no query client (docs/v3/spikes/provider.md).
export const PROVIDER_V3_CEILING = 1000

// The smallest island (an Astro island's own root): a router-less provider plus one `Button`.
export const ISLAND_BUTTON_CEILING = 10000

export const rows: readonly RowDef[] = [
  {
    id: 'provider-v3',
    unit: 'bytes',
    order: 115,
    label: PROVIDER_V3_LABEL,
    ceiling: PROVIDER_V3_CEILING,
    measure: async () => (await measureProviderV3()).providerGzipBytes,
  },
  {
    id: 'island-button',
    unit: 'bytes',
    order: 117,
    label:
      'smallest island: router-less BasaltProvider + Button, gzip B minus base0, peers bundled',
    ceiling: ISLAND_BUTTON_CEILING,
    measure: measureIsland,
  },
  {
    id: 'provider-v3-banned',
    order: 116,
    label: 'v3 provider skeleton: persisted, Toast, cn, message and Intl modules in the closure',
    ceiling: 0,
    measure: async () => gate((await measureProviderV3()).bannedInChunk),
  },
]
