import { SiteSearch } from 'basalt-ui/search'
import type { ReactElement } from 'react'

/** The trigger alone; the palette and the index load only when the reader reaches for it. */
export function Demo(): ReactElement {
  return (
    <SiteSearch
      label="Search"
      placeholder="Search docs, guides and articles"
      closeLabel="Close search"
      allLabel="All"
      typeLabels={{ docs: 'Docs', guide: 'Guides', article: 'Articles' }}
      emptyLabel="No page matches."
      resultsLabel="Results"
      loadingLabel="Searching"
      errorLabel="Search could not load."
    />
  )
}
