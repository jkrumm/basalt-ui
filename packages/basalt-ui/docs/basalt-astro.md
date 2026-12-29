---
name: basaltAstro
use when: 'an Astro site renders `basalt-ui/static` parts and wants basalt''s CSS, fonts and head scripts'
never when: 'the site is a Vite or TanStack Start app (use `basalt()` from `basalt-ui/vite`)'
instead: [basalt]
subpath: basalt-ui/astro
peers: ['@astrojs/react', '@resvg/resvg-js', '@tailwindcss/vite', astro, pagefind, satori, tailwindcss]
slots: []
---

# basaltAstro

The Astro integration of the `site` profile. Put it after `react()`; do not also add
`@tailwindcss/vite` by hand.

## Signature

```ts
basaltAstro(options?: BasaltAstroOptions): BasaltAstroIntegration
  scheme?: ThemeScriptOptions  // Scheme options (`basalt-ui/theme-script`): the boot script reads and the theme switch writes the same key, attribute and cookie
  fonts?: boolean | BasaltFontsOptions  // Register basalt's faces with the Astro Fonts API, from the installed `@fontsource-variable` packages
  sources?: boolean  // Write `.basalt/sources.css` and inject it on every page in place of `basalt-ui/static.css`
  markdown?: SiteMdxLabels  // Give plain `.md` content the parts an `.mdx` page gets from `siteMdxComponents`: a copy button on each code block, an anchor on each `h2`-`h4` and a scroller around each table
  speculation?: false | "prefetch" | { prefetch: { exclude?: readonly string[]; }; }  // Prefetch same-origin document links: the build writes `speculationrules.json` and logs the `Speculation-Rules` header the host must send with each document
  crawl?: BasaltCrawlOptions  // Write what crawlers and coding agents read into the built site: `robots.txt` (every known crawler allowed), `llms.txt` and a Markdown twin per content page
  shareImages?: boolean | ShareImageOptions  // Draw one 1200x630 PNG per page at the end of a static build, from the page's `og:title` and `og:description`, in the site's token colors and heading face, with its mark, and name it in the page's head (`SiteHead`, or the build for a page with another head)
```

`BasaltAstroIntegration`, `BasaltAstroOptions`, `BasaltCrawlOptions`, `BasaltFontsOptions`, `ShareImageOptions` import from `basalt-ui/astro`: `import type { BasaltAstroIntegration, BasaltAstroOptions, BasaltCrawlOptions, BasaltFontsOptions, ShareImageOptions } from 'basalt-ui/astro'`.

`SiteMdxLabels` import from `basalt-ui/static`: `import type { SiteMdxLabels } from 'basalt-ui/static'`.

`ThemeScriptOptions` import from `basalt-ui/theme-script`: `import type { ThemeScriptOptions } from 'basalt-ui/theme-script'`.

## Example

```tsx
import react from '@astrojs/react'
import { defineConfig } from 'astro/config'
import { basaltAstro } from 'basalt-ui/astro'

export default defineConfig({ integrations: [react(), basaltAstro()] })
```
