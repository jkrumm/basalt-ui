# Topic record: can a linter keep an AI agent from building ugly UI

Run 2026-12-16 with a web search, one phrasing per line. No search volumes were read, so none are stated.

## Candidate titles

- Can a linter keep an AI agent from building ugly UI? (chosen: the owner's plan; 12 words against the skill's 10)
- Do lint rules fix AI-generated UI?
- Can AI judge UI design taste?
- Who reviews the UI an agent builds?

## Phrasings and what the top results argue

| Phrasing                                           | What the results argue                                                      |
| -------------------------------------------------- | --------------------------------------------------------------------------- |
| can a linter keep AI agents from writing ugly UI   | yes for tokens, approved components and accessibility basics, not for taste |
| lint rules for AI generated UI design consistency  | a set of linters (shadcn/lint, Deslint, Impeccable) catch off-token values  |
| eslint design system rules for coding agents       | a failing rule works as a repair instruction where prose rules drift        |
| can AI judge UI design taste                       | models approximate broad preference, not one person's taste; contested      |
| AI reviewer agent screenshot review UI quality     | screenshot critique tools and a read-only reviewer in a fresh context       |
| how to enforce design tokens with AI coding agents | lint plus agent instructions; a token file alone is a suggestion            |

## The gap

The results are tool lists. None says where the line runs between what a rule settles and what needs a rendered review, or shows a scored round. The article draws that line and quotes a real round with its limits.

## Sources cited in the article

- docs/archive/landing/round-2.md (read at build by src/lib/landing-score.ts)
