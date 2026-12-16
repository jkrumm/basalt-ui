---
name: SiteSearch
use when: 'a content site indexed by `basaltSearch()` needs search in its header'
never when: 'the page lives inside `AppShell` (the shell''s command palette searches the app)'
instead: [defineCommands]
subpath: basalt-ui/search
peers: [react, react-dom]
slots: [site-search, site-search-dialog]
---

# SiteSearch

The search of a content site: a button and a palette over the Pagefind index that `basaltSearch()`
writes. The button, Cmd or Ctrl K, or `/` outside a text field opens a native modal dialog with a
field, one filter button per page type and up to eight results; the arrows move, Enter follows,
Escape closes. Pagefind's script is imported when the reader reaches for the button (pointer or
focus) or presses a shortcut, never on page load. An Astro page uses `basalt-ui/astro/SiteSearch.astro`,
which ships no island; this component there needs a `client:*` directive. Every word
is a prop. Two copies on a page (a header draws its actions in the bar and in the phone menu) share
the shortcut: one dialog opens.

## Signature

```ts
SiteSearch({ pagefindUrl, load, className, ...words }: SiteSearchProps): ReactElement
  label: string  // The trigger's word, and the accessible name of the dialog and its field ("Search")
  placeholder: string  // The field's placeholder ("Search docs and articles")
  closeLabel: string  // The close button's accessible name ("Close search")
  allLabel: string  // The filter button that searches every type ("All")
  typeLabels: Readonly<Record<string, string>>  // The other filter buttons in order, keyed by the value of the index's `type` filter: `{ docs: 'Docs', guide: 'Guides', article: 'Articles' }` for the `basaltSearch()` default
  emptyLabel: string  // Shown when a search finds nothing
  resultsLabel: string  // The result list's accessible name ("Results")
  loadingLabel: string  // Shown while the first results are on their way
  errorLabel: string  // Shown when the index cannot be loaded or read
  pagefindUrl?: string  // Where `basaltSearch()` wrote Pagefind's script
  load?: () => Promise<SiteSearchPagefind>  // Replaces the import of `pagefindUrl`: a test passes its own index
  className?: string
```

`SiteSearchPagefind`, `SiteSearchProps` import from `basalt-ui/search`: `import type { SiteSearchPagefind, SiteSearchProps } from 'basalt-ui/search'`.

## Example

```tsx
<SiteSearch
  client:idle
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
```
