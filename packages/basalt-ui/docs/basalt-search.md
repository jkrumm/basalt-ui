---
name: basaltSearch
use when: 'an Astro site searches its own docs, guides and articles with no search server'
never when: 'the site runs Starlight, which writes its own index to the same folder'
instead: [basaltAstro]
subpath: basalt-ui/astro
peers: ['@astrojs/react', '@resvg/resvg-js', '@tailwindcss/vite', astro, pagefind, satori, tailwindcss]
slots: []
---

# basaltSearch

The search index of a built Astro site: Pagefind over the `<main>` of each docs, guides and articles
page, with a `type` filter (`docs`, `guide`, `article`), written to `<outDir>/pagefind` for the
Pagefind JS API. A result links where the site serves the page: no `.html` on a `build.format: 'file'`
site, and the slash `trailingSlash` asks for. Needs the optional peer `pagefind`. The built pages
stay as they are.

## Signature

```ts
basaltSearch(options?: BasaltSearchOptions): BasaltSearchIntegration
  lang?: string  // The language Pagefind splits and stems words by, for every page
  sections?: Readonly<Record<string, string>>  // The pages to index: a type name (a value of the `type` filter) and the glob of its built HTML files, from the output directory
```

`BasaltSearchOptions` import from `basalt-ui/astro`: `import type { BasaltSearchOptions } from 'basalt-ui/astro'`.

## Example

```tsx
import { basaltAstro, basaltSearch } from 'basalt-ui/astro'
export default defineConfig({ integrations: [react(), basaltAstro(), basaltSearch()] })
```
