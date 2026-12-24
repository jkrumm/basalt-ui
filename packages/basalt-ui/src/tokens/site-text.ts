/**
 * The type steps that only a content site has: a block heading on a narrow container (`text-title`,
 * between `lg` and `display`, so it sits under a `display` page title) and four past `display`: the dense fact row's large figure (`text-figure`, 32 px) and, for a
 * landing page's title (`text-headline` at 40 px, a phone's step between `display` and `hero`, then
 * `text-hero`, `text-masthead`). They are theme entries of `static.css`, not
 * `--basalt-*` tokens: an app's largest size stays `display` (30 px), and the public token count has a
 * ceiling. `cn` knows the names, so
 * `text-hero` beside `text-foreground` is a size and a color, never a conflict.
 */
export const SITE_TEXT_STEPS = [
  ['title', '1.5rem', '1.25'],
  // The large figure of a dense fact row, in the body face.
  ['figure', '2rem', '1.1'],
  ['headline', '2.5rem', '1.1'],
  // The two display steps carry their own tight tracking; a `tracking-*` class still wins.
  ['hero', '3.25rem', '1.05', '-0.025em'],
  ['masthead', '4.5rem', '1', '-0.035em'],
] as const
