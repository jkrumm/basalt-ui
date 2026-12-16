Recipes for the picture and the layer a page of this skill needs; the parts come from basalt-ui, the timing is yours.

## A live product picture

1. The fixture is a typed array in the site's own module: 8 to 20 rows, values that differ per row, a date and an amount that stay believable when the list starts over.
2. A hook `useBeat(root)` counts beats, one every 3 to 5 seconds, only while the island's root is on screen (IntersectionObserver) and `prefers-reduced-motion: reduce` does not match. Under reduced motion it stays on beat 0.
3. Each beat derives the picture from the fixture by `beat % rows.length`: a payment lands, a row arrives (`EventList` animates an arrival), a figure counts (`StatCard`), a point rises (`Sparkline` or a cartesian chart).
4. It is a React island, `client:idle` above the fold and `client:visible` below.
5. Every chart and sparkline has a tooltip.
6. The first frame, before any beat, is the finished picture.

## The agent session

A compact session beside a growing real part tells the agent story without code.

- One side is a column of typed steps: kinds You, Skill, Part, Lint and Doctor, each a `Badge` with a tone. The other side is a real part that gains one piece per step: a stat card, then a sparkline, then a table.
- The first prompt is open-ended: it starts a conversation about what to build.
- The player advances one step every 1,100 ms, once, when the root is 35 % on screen. Under reduced motion it shows every step at once.
- No code lines, no transcript, no install line.

## The gamified layer

For a product with a game (a deck of cards, dice, a board):

- At least three of its objects drift calmly behind the stage (the product picture), never behind the headline and never a single one, which reads as a mistake.
- They never cross text, carry `aria-hidden` and stand still under reduced motion.
- They are drawn in ink and the surface colors, not brand blue.
