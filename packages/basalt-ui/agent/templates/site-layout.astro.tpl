---
// The one layout of the site's pages, written by `basalt-ui init --profile site`; it is yours to edit.
// basaltAstro() in astro.config adds basalt's sheet and head scripts; this file adds the faces and the head.
import type { SiteHeadProps } from 'basalt-ui/astro'
import BasaltFonts from 'basalt-ui/astro/BasaltFonts.astro'
import SiteHead from 'basalt-ui/astro/SiteHead.astro'

// Each page passes its title and description; `<SiteHead />` writes the canonical URL from `site` in astro.config.
interface Props extends SiteHeadProps {}
---

<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <SiteHead {...Astro.props} />
    <BasaltFonts />
  </head>
  <body>
    <slot />
  </body>
</html>
