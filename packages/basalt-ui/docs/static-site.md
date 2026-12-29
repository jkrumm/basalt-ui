# A static site on the tokens

This page is the `tokens` profile: the CSS entries and one head script, for a page that is not an Astro project. A content site on Astro takes the `site` profile instead, which runs React parts at build time: `docs/astro.md` (`basalt-ui docs astro`).

A static page needs no React, no Tailwind and no framework of yours. `basalt-ui` ships the token layer as four
CSS entries, one head script and one CLI verb. They read the same `--basalt-*` variables an app built
on the component layer reads, so a landing page and the product look like one thing.

```sh
bun add basalt-ui
```

The install brings `basalt-ui`, the three variable fonts and the package's dependencies: every engine
under the app parts, and the React those engines require. It brings no framework, and none of it reaches
a static page. The four entries total about 17.7 KB.

## The four CSS entries

Import them in this order from your CSS bundler (Astro, Vite) or copy the files next to the page. `fonts.css` names
its six woff2 files relative to itself (`./files/`), so copy `dist/css/files` beside it too.

```css
@import 'basalt-ui/fonts.css'; /* @font-face only: the woff2 files sit in dist/css/files, resolved by a bundler or copied with the sheet */
@import 'basalt-ui/tokens.css'; /* unlayered on purpose: :root[data-theme] must out-rank :root */
@import 'basalt-ui/typography.css'; /* @layer basalt.type: the 7-rung type ladder and the base rules */
@import 'basalt-ui/prose.css'; /* @layer basalt.prose: .basalt-prose, every selector inside :where() */
```

| Entry            | Holds                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `tokens.css`     | the `--basalt-*` roles for light and dark, radii, density, the `prefers-color-scheme` fallback |
| `typography.css` | `--basalt-text-*` rungs, `:where(:root)` base, focus ring, reduced-motion reset                |
| `prose.css`      | `.basalt-prose` for h2-h6, paragraphs, lists, code, tables                                     |
| `fonts.css`      | the `@font-face` rules for the three faces plus Head Digits                                    |

Your own rules beat `.basalt-prose` without `!important`. Read color, spacing and type through
`var(--basalt-*)`, never a literal.

## Spacing, layers and letter spacing

Plain CSS reads the same scales the classes do. Space on the unit, `--basalt-space` (0.25rem):
`calc(var(--basalt-space) * n)`, with `n` a ladder step (integers, and halves below 4). `* 4` is what
`p-4` draws, and retuning the one name on `:root` moves both. There is no numbered space family; in
long-form text the three `--basalt-rhythm-*` steps follow the type size.

```css
.panel {
  padding: calc(var(--basalt-space) * 4);
  gap: calc(var(--basalt-space) * 1.5);
}

.table-head {
  position: sticky;
  top: 0;
  z-index: var(--basalt-z-sticky);
}
```

Stack on a named layer. The package's own parts sit on these, so a page can place itself above or
below one without guessing:

| Layer                | Value | What sits there                                         |
| -------------------- | ----- | ------------------------------------------------------- |
| `--basalt-z-sticky`  | 10    | pinned inside scrolling content: a table head, a footer |
| `--basalt-z-bar`     | 20    | the sticky page bar, a panel docked beside the page     |
| `--basalt-z-panel`   | 30    | a panel over the page: peek, dock, the phone drawer     |
| `--basalt-z-chrome`  | 40    | chrome over panels: the phone section bar, a float      |
| `--basalt-z-overlay` | 50    | dialog, sheet, popover, menu                            |
| `--basalt-z-toast`   | 60    | toasts, over every popup                                |

`0` to `3` stays a number: the order inside one part. `calc(var(--basalt-z-sticky) + 1)` puts one thing
just over a layer. Two letter-spacing tokens: `--basalt-tracking-head` for a large heading,
`--basalt-tracking-label` for a small label that needs more room between letters. `basalt-ui lint` holds all three scales in
`.css`, `.html`, `.astro` and `.mdx`.

## Diagrams (archify)

A fifth, opt-in entry themes an [archify](https://github.com/tt-a1i/archify) diagram: load
`basalt-ui/archify.css` after `tokens.css` and set `data-preset="basalt"` on the inline `<svg>` or its
wrapper. The one `[data-preset='basalt']` block maps all 32 archify variables to `--basalt-*` tokens, so the
diagram follows the page's light and dark scheme with no second palette. The diagram's background reads
`--basalt-surface` (the canvas); on a card, set `--basalt-surface: var(--basalt-card-face)` on the card, or
`data-surface='card'` where `tailwind.css` is loaded (it owns that attribute rule). The file is unlayered on purpose (archify's
own theme blocks are, and an unlayered rule out-ranks a layered one); it needs `tokens.css` loaded, since
it carries no fallback colors.

## Retune the tokens

`tokens.css` is replaced, never stacked on. An install with `.basalt/manifest.json` retunes there: set the flags in the `flags` of the `tokens` row (the `css` and the `json` row alike), run `basalt-ui sync` and commit the files. A page without a manifest emits its own with `tokens:css` and commits the file:

```sh
./node_modules/.bin/basalt-ui tokens:css --accent <hex> --vibrancy 2 --out src/styles/tokens.css
./node_modules/.bin/basalt-ui tokens:css --accent <hex> --vibrancy 2 --format json --out src/tokens.json
```

`tokens:css --surfaces bright` is an opt-in token sheet setting for apps whose frame (rail and header), page and wells must stand apart. It gives a near-white page (the work surface), a darker well, and white raised planes and fields. Cards take the page color and are drawn by their ring. Accent, series and text colors stay the same.

The JSON carries the resolved hex per opaque role and scheme, for `theme-color` metas and email.
Without a manifest, add `--check` to either command in CI: it writes nothing and exits 1 when the committed file differs. With one, `sync --check` covers it.

The sheet also carries an increased-contrast palette derived from the same config. A reader whose system
asks for more contrast (`prefers-contrast: more`) gets it with nothing to set up, and `data-contrast="more"`
on `<html>` forces it, as `data-theme` forces a scheme. Any other explicit `data-contrast` value, such as `off`, sets the standard palette even when the system asks for more. Text reaches 7:1, fills and chart marks 4.5:1,
input borders 3:1 and hairlines 2:1.

## The theme script

`auto` needs no JavaScript: `tokens.css` follows `prefers-color-scheme` while `<html>` carries no
`data-theme`. The script adds the stored choice before first paint. Copy it into `<head>` verbatim,
or call `themeScript({ appearance: false })` from `basalt-ui/theme-script` at build time. A static page
has no appearance setter, so the literal below is the scheme half plus the iOS zoom clause; a test keeps it byte-equal to
`themeScript({ appearance: false })`.

<!-- prettier-ignore -->
```html
<script>
(function(){var d=document.documentElement,a="data-theme",c=null,v;if(d.hasAttribute(a))return
function t(f){try{var x=f();if(x==="light"||x==="dark"||x==="auto")return x}catch(e){}}
function s(k){return t(function(){return localStorage.getItem(k)})}
v=s("basalt:scheme")||t(function(){return c&&document.cookie.split(/;\s*/).reduce(function(r,p){
return r||(p.indexOf(c+"=")===0?p.slice(c.length+1):r)},"")})||"auto"
if(v==="light"||v==="dark")d.setAttribute(a,v)})()
;(function(){var n=navigator,u=n.userAgent;if(!(/iP(hone|od|ad)/.test(u)||/Macintosh/.test(u)&&n.maxTouchPoints>1))return;function f(){var m=document.querySelector('meta[name="viewport"]');if(m&&!/maximum-scale/.test(m.content))m.content+=", maximum-scale=1"}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",f):f()})()
</script>
```

It reads `localStorage['basalt:scheme']` (a raw `light`, `dark` or `auto` string), then the cookie
if you name one, then the default. It stamps
`data-theme` only for `light` or `dark`, never overrides an attribute already present, and survives
storage that throws.

| Option      | Default         | Effect                                                                       |
| ----------- | --------------- | ---------------------------------------------------------------------------- |
| `key`       | `basalt:scheme` | the storage key                                                              |
| `default`   | `auto`          | the scheme when nothing is stored; `'dark'` stamps dark whatever the OS says |
| `cookie`    | none            | a cookie to read after both keys                                             |
| `attribute` | `data-theme`    | the attribute to stamp                                                       |

## React islands

A React island on a static page (an Astro component with a `client:*` directive) mounts its own React
root. It can use the `basalt-ui/ui/*` primitives with no router, no query client and no shell: no
primitive needs `BasaltProvider`, and none needs a router. Each one renders and hydrates with no
provider and inside a provider with no `link`; `primitive.contract.test.tsx` runs both for every
`ui` module. Declare the islands' directory as a `parts` root in `.basalt/manifest.json`.

Wrap an island in `<BasaltProvider locale="de-DE">` only for what it changes:

| Prop       | Read by                                                                                        | Without it                                |
| ---------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `locale`   | the locale figures and dates print in, typed numbers are read in and option text is matched in | English                                   |
| `timeZone` | the zone `useFormat` prints instants in                                                        | `UTC`                                     |
| `messages` | the built-in words a part says                                                                 | the English ones                          |
| `scheme`   | the page: `data-theme` on `<html>` and the stored choice                                       | the head script's choice, else the system |
| `link`     | `Card`'s `href` and the composites' link props                                                 | a plain `<a>`                             |

Omit `scheme` in an island: the head script owns the first paint, and two islands that each set it
would write the stored choice twice. The provider costs about 0.5 KB gzip on top of React, and the
smallest island (a provider and one `Button`) about 9 KB, nearly all of it the button's class table;
`check-budgets` holds both (rows `provider-v3` and `island-button`).

## A site with styles of its own

When an Astro site with its own stylesheet takes the `site` profile (`docs/astro.md`), three things change.

- **Class names can collide with Tailwind utilities.** A class in your stylesheet or a component's `<style>`, such as `.outline` or `.reveal`, also gets the utility's rules, so an icon grows a box or an element animates twice. `basalt-ui doctor` warns with file and line. Rename the class unless you mean both.
- **List markers disappear outside `Prose`.** Tailwind's preflight removes bullets and numbers. Wrap long-form text in `Prose`, or set `list-style` on your own list.
- **Lint rules live in two files.** `init` and `sync` write `extends`, the preset's `settings` and ignored trees into `.oxlintrc.json`. Keep your rules in `.oxlintrc.base.json` and list it first: `"extends": ["./.oxlintrc.base.json", "./.oxlintrc.basalt.json"]`.

## What a static page does not get

Components, the Tailwind bridge, charts and the shell are other profiles. They read the same tokens,
so moving up later changes no color. Firefox and Safari are not covered by the browser tests.
