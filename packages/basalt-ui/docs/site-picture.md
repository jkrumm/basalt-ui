---
name: SitePicture
use when: 'a content page shows a screenshot that exists in light and dark'
never when: 'the picture is a post''s cover in a list (use `SitePostList layout="cards"`''s `image`)'
instead: [SitePostList]
subpath: basalt-ui/static
peers: [react]
slots: [site-picture]
---

# SitePicture

A picture with one file per color scheme, for a product shot that follows the page: the system's
scheme, or the reader's choice on `data-theme`. Two lazy images, of which CSS shows one, so the
page needs no script and fetches only the file it shows (with scripting off a browser ignores
`loading="lazy"` and fetches both). Switching the scheme loads the other file then. With `accent`, a
pair per accent the reader can pick (`AccentSwitch`): CSS on `data-accent` shows that pair in place
of the default one, and the other pairs are never fetched. A picture that reads the same in both
schemes (a photo) is a plain `<img>`. The box holds a card-face fill until the file arrives. With
`loading="eager"` the shown file loads with the page: `siteScript()` turns that image eager, and again
after a scheme or accent switch, so this one needs the script.

## Signature

```ts
SitePicture({ light, dark, narrow, accent, alt, loading, className, imageClassName, }: SitePictureProps): ReactElement
  light: SiteShot
  dark: SiteShot
  alt: string  // What the picture shows, the same words for both schemes
  loading?: "lazy" | "eager"  // `'eager'` loads the file the page shows with the page, ahead of the scroll, and still not the other scheme's; default 'lazy'
  narrow?: SiteShotPair  // Other files for a viewport up to 40rem wide: a phone shot of the same view
  accent?: Readonly<Partial<Record<"blue" | "violet" | "rose" | "orange" | "green" | "teal", SiteAccentShots>>>  // Files for the accents the reader can pick, each shown while `<html>` wears that `data-accent` and fetched then alone
  className?: string  // On the box around the picture: a width, margins, a grid area
  imageClassName?: string  // On the image, which fills the box's width: a crop (`aspect-4/5 object-cover object-top`)
```

`SiteShot` import from `basalt-ui/static`: `import type { SiteShot } from 'basalt-ui/static'`.

## Example

```tsx
<SiteWindow>
  <SitePicture
    alt="The dashboard"
    light={{ src: '/dashboard-light.webp', width: 1440, height: 900 }}
    dark={{ src: '/dashboard-dark.webp', width: 1440, height: 900 }}
    accent={{
      violet: {
        light: { src: '/dashboard-violet-light.webp', width: 1440, height: 900 },
        dark: { src: '/dashboard-violet-dark.webp', width: 1440, height: 900 },
      },
    }}
  />
</SiteWindow>
```
