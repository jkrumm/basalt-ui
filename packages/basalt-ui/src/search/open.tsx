import { createRoot } from 'react-dom/client'
import { pagefindReach } from './site-search'
import type { SiteSearchProps } from './site-search'
import { Palette } from './site-search-frame'

/** What `SiteSearch.astro` writes on its button: the island's props that are plain data. */
export type OpenSiteSearchProps = Omit<SiteSearchProps, 'load' | 'className'>

/** One per index URL, so a second opening searches the index the first one loaded. */
const reaches = new Map<string | undefined, ReturnType<typeof pagefindReach>>()

/**
 * Draws the palette in its own root at the end of the body and takes it away when it closes: what a
 * static page imports when the reader first asks for the search.
 */
export function openSiteSearch(
  { pagefindUrl, ...words }: OpenSiteSearchProps,
  onClose: () => void,
): void {
  const reach = reaches.get(pagefindUrl) ?? pagefindReach(pagefindUrl)
  reaches.set(pagefindUrl, reach)
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  root.render(
    <Palette
      {...words}
      reach={reach}
      onClose={() => {
        root.unmount()
        host.remove()
        onClose()
      }}
    />,
  )
}
