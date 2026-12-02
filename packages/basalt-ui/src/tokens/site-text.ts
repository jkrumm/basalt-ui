/**
 * The two type steps past `display` that only a content site has: a landing page's title (`text-hero`,
 * `text-masthead`). They are theme entries of `static.css`, not `--basalt-*` tokens: an app's largest
 * size stays `display` (30 px), and the public token count has a ceiling. `cn` knows the names, so
 * `text-hero` beside `text-foreground` is a size and a color, never a conflict.
 */
export const SITE_TEXT_STEPS = [
  ['hero', '3.25rem', '1.05'],
  ['masthead', '4.5rem', '1'],
] as const
