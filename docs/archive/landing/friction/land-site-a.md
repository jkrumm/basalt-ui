# Friction: land-site-a (/lab/a)

Each place where a shipped part was missing or in the way while building landing variant A, with a repro. Where the page
works around one, the workaround is named; nothing here patches the package.

## 1. No copy action for the page's one action

**Outcome: fixed. `SiteCodeBlock` takes `action`, a filled labelled copy button (Issue 6969). Replaces `landing-a/PromptBar.astro` and its hand-copied `data-basalt-*` attributes and `FILLED_ACTION` classes.**

The brief's action is "copy the prompt for your agent". `SiteHero` and `SiteCallToAction` take `actions` as links only
(`SiteAction = { href, label, primary? }`), and `SiteCodeBlock`'s copy button is an icon with no visible label, so the
strongest control on the first screen cannot be a copy.

Repro, in any `site` page:

```astro
<SiteHero title="..." actions={[{ href: '#', label: 'Copy the agent prompt', primary: true }]} />
<!-- renders <a href="#">: a link that copies nothing -->
```

Workaround: `apps/marketing/src/components/landing-a/PromptBar.astro` hand-writes the bar on the internal
`data-basalt-code` / `data-basalt-copy` / `data-basalt-copy-status` attributes of `siteScript()` and copies
`FILLED_ACTION`'s classes, which `basalt-ui/static` does not export. A rename of either breaks the page silently.
Wanted: a `SitePromptBar` (or a copy kind of `SiteAction` with `text`), a labelled filled button that copies a `pre`
showing its first line.

## 2. `SiteSplit` requires `media`, which an Astro page can only pass as a slot

**Outcome: fixed. `SiteSplit` `media` is optional in the type (Issue 6969). Replaces `media={null}` beside the slot.**

`apps/marketing/src/AGENTS.md` says a node passed to a part is a named slot. `SiteSplit`'s `media` is a required prop, so
`astro check` fails on the slot form the skill's own example uses (`apps/playground-astro/site/pages/showcase.astro`
does the same and is not checked):

```astro
<SiteSplit title="t" text="x"><Fragment slot="media"><Island client:visible /></Fragment></SiteSplit>
<!-- astro check: ts(2322) Property 'media' is missing in type ... but required in type 'SiteSplitProps' -->
```

Workaround: `media={null}` beside the slot; the React renderer spreads slots over props, so the slot wins. Wanted:
`media` optional in the type, or the slot named in the docs as the Astro form.

## 3. No block for a section of your own

**Outcome: fixed. `SiteSection` (Issue 6969) draws the shared heading and the frame. Replaces the hand-copied `BlockHead` classes in the four sections of this page.**

`references/patterns.md` sends a section with no pattern part to `BLOCK_FRAME`, but the block heading (`BlockHead`:
`h2` plus standfirst at the blocks' sizes) is not exported, and `SiteTabs` has no title. Four sections of this page
(the tour over `SiteTabs`, the full-width live table, the agent setup, the close) copy BlockHead's classes by hand:
`font-head text-title font-semibold text-balance text-foreground @wide:text-display`.

Repro: put a full-width `DataTable` island under a heading. `SiteSplit` squeezes it into the media column (it falls to
its list layout and leaves a tall empty text column), `SiteBento` crops it, and no block takes a title over a
full-width body. Wanted: `SiteSection` (`title`, `description`, `aside`, `children` at the frame's width).

## 4. `SiteBand` is no container

**Outcome: filed. Issue 6972; one page, a one-class workaround, below the rule's bar.**

A band's children are `BLOCK_FRAME` elements, and the site keys layout on containers, but `SiteBand` declares none. A
container variant inside a band with no landing block between resolves against the next container up, here none, so
it stays at its base value at every width.

```astro
<SiteBand tone="raised"><div class="flex flex-col @narrow:flex-row">...</div></SiteBand>
<!-- column at 1440 too -->
```

Workaround: `className="@container"` on the band. Wanted: the band is a container, as every landing block is.

## 5. A product picture cannot follow the theme switch, and has no phone-only form

**Outcome: fixed on master by `SitePicture` (Issue 6913) for following the scheme switch; the phone-only form and its box size are filed with entry 7 of land-site-b (Issue 6977). `landing-a/PhoneShot.astro` stays until then.**

`ProofShot` picks light or dark by `prefers-color-scheme`; a visitor on a light system who switches the page to dark
sees light captures on a dark page, because no part swaps a picture by `data-theme`. The page shots pass only
because `basalt-ui shot` sets both. Inside `SitePhoneFrame` the picture must be the phone capture at every width,
which `ProofShot` shows only below 40rem, so `landing-a/PhoneShot.astro` repeats its source logic for the phone files.

Repro: open `/lab/a` on a light system, press the dark scheme button: every capture stays light.
Wanted: a picture part taking `{ light, dark }` sources (and a viewport form) that follows the scheme attribute.

## 6. The header's filled action competes with the page's

**Outcome: fixed in the app: `Layout` takes `primary`. Nothing for the package.**

`SiteHeader` `primary` is "the page's one action", but `Layout.astro` fixed it to "Get started" on every page; on a
landing page whose action is a copy that is a second filled button of equal weight (round 1 review, Action). Site-side,
not the package: `Layout` takes `primary`, and `/lab/a` passes `null`.
