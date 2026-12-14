---
name: SiteHero
use when: 'a landing or product page opens with what the product is and what to do next'
never when: 'the page is an article or a docs entry (use `SiteArticle`)'
instead: [SiteArticle]
subpath: basalt-ui/static
peers: [react]
slots: [site-hero]
---

# SiteHero

The top of a landing page: pill, title, standfirst, actions and the picture, beside the text or
under it. The block is its own container: `split` puts the picture beside the text from
64rem and under it below that. A hero persuades: one promise and the real product, shown large in
`media` (it may hold an island) in a flat, frontal frame: tokens only, with no tilt and no drop
shadow on the picture. It may take one effect, an `accent` or a `video`; without one it does not
move by itself, and the motion classes of a static page are in `basalt-ui docs astro`.

## Signature

```ts
SiteHero({ title, description, actions, children, media, layout, bleed, pill, note, titleSize, titleWidth, actionsAfter, accent, video, className, }: SiteHeroProps): ReactElement
  // either accent or video
  accent?: "beam" | "mesh"  // One effect of the static kit: `beam` rings the picture with light, `mesh` drifts soft light behind the whole hero
  video?: { src: string; type: string; poster: string; }  // A decorative background behind the content: the poster, and over it the video, muted and looping, under a scrim
  title: ReactNode  // The page's one `h1`
  description?: ReactNode  // The standfirst under the title
  actions?: readonly SiteAction[]  // The calls to action, as links; at most one `primary`
  children?: ReactNode  // Under the title and standfirst: an install command, a line of fine print
  media?: ReactNode  // The picture: an image, a static part (a `SiteWindow` around a product shot), or an island
  layout?: "stacked" | "split" | "centered"  // `split` (default): text beside the picture
  bleed?: boolean  // In `stacked` and `centered`: from a 50rem hero the picture runs off the section's end edge and is cut there, so put nothing at its end (a `SiteWindow` toolbar); narrower, it keeps the frame's width so nothing of it is lost
  pill?: Pick<SiteAction, "label" | "href">  // An announcement link above the title: dated news (a release), never a slogan
  note?: ReactNode  // Beside the actions: the one line that removes the last doubt ("No account needed")
  titleSize?: "hero" | "masthead"  // The title's largest size: `hero` (52px, default) or `masthead` (72px), for a short title only
  titleWidth?: "wide" | "narrow"  // The title's measure: `narrow` (22 characters, default) or `wide` (34) so a long headline runs in two lines
  actionsAfter?: boolean  // The actions and the note go under `children` (the prompt they act on) instead of above it
  className?: string
```

`SiteAction` import from `basalt-ui/static`: `import type { SiteAction } from 'basalt-ui/static'`.

## Example

```tsx
<SiteHero
  layout="stacked"
  pill={{ href: '/changelog', label: 'Rooms can be reused' }}
  title="Plan a sprint in one call"
  description="Estimate together, without an account."
  actions={[{ href: '/room', label: 'Start a room', primary: true }]}
  note="Free, no sign-up"
  media={
    <SiteWindow variant="browser" title="example.com/room" crop>
      <img src="/room.png" alt="A planning room" />
    </SiteWindow>
  }
/>
```
