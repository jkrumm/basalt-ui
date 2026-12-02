---
// The one layout of the site's pages, written by `basalt-ui init --profile site`; it is yours to edit.
// basaltAstro() in astro.config adds basalt's sheet and head scripts; this file adds the faces and the head.
import type { SiteHeadProps } from 'basalt-ui/astro'
import BasaltFonts from 'basalt-ui/astro/BasaltFonts.astro'
import SiteHead from 'basalt-ui/astro/SiteHead.astro'

// Each page passes its title and description; `<SiteHead />` writes the canonical URL from `site` in astro.config.
// A page in another language passes its `lang` (it picks the Han faces and the hyphenation) and the
// `alternates` of its translations. A page puts its own head tags (a favicon, an analytics tag) in
// `<Fragment slot="head">`.
interface Props extends SiteHeadProps {
  lang?: string
}

const { lang = 'en', ...head } = Astro.props
---

<!doctype html>
<html lang={lang} dir="ltr">
  <head>
    <SiteHead {...head}><slot name="head" /></SiteHead>
    <BasaltFonts />
  </head>
  <body>
    <slot />
  </body>
</html>
