# Landing pages: concept (December 2026)

The base every `land-*` plan row builds on (`docs/plan/land/`). It covers two products: basalt-ui (`apps/marketing`, basalt-ui.com) and
Free Planning Poker (`apps/site` in its own repository). Their briefs are `brief-basalt-ui.md` and `brief-free-planning-poker.md` in this folder;
the section patterns are `patterns.md`, the score is `rubric.md`. Facts were read on 2026-12-11.

## Why our pages are correct and weak

1. **They sell the wrong thing.** basalt-ui.com's h1 and bento describe the Astro site kit; the shell, tables, charts, AI chat and agent layer never
   appear (`apps/marketing/src/lib/landing.ts`). The comparison table compares basalt with its own three profiles.
2. **The first screen is empty.** shadcn/ui, ReUI, Linear and Attio fill the first 900 px with a whole product surface. Ours shows two small stat cards
   over about 300 px of nothing.
3. **Our own doctrine forbids more.** `AGENTS-block.site.md.tpl` says "Restraint over a bold aesthetic" for every page kind, and `hero.tsx` says "No gradient
   and no ornament". That is right for a dashboard and an article and wrong for a page whose job is to persuade.
4. **The rubric cannot see it.** `rubric-site.md` scores 100 minus defects, so a page that says nothing and breaks nothing scores 100.
5. **The skill is a block list.** `basalt-site` names Header, Hero, Bento, Comparison, Questions, CTA. The page follows that list exactly, with no concept, no
   copy phase, no variants and no look at the render.
6. **They talk.** The two rejected pages carry 581 and 503 prose words (the `metrics.json` of each fixture) against Linear's 321 (the bench record), and
   the rubric scored both 91, so it rewarded the text (owner verdict 2026-12-14).

## Two postures

| Posture           | Pages                                                      | Rule                                                                                                       |
| ----------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Operate, read** | app pages, docs, guides, articles, legal pages             | restraint; the existing law                                                                                |
| **Persuade**      | a landing page, a product or feature page, a campaign page | full commitment: one promise, the real product large, one bold move, motion that shows the product working |

Persuade still keeps: tokens only, both color schemes, contrast, logical properties, zero module JavaScript outside islands, the budgets, reduced motion.
The owner's direction for it (voice memo, 2026-12-11, translated): pages that "deliver the key message", "professional, well animated, good spacing, great
responsiveness", "ahead of the industry"; components "already there, good and totally flexible". "text, text, text" is the failure (2026-12-14), and his verdict passes a page, the
rubric is a floor (2026-12-16).

## The five phases of a landing page

Each phase leaves an artifact, so a reviewer can see which one failed.

1. **Brief.** Audience, job, the alternative used today, one promise a competitor cannot sign, three proof objects that are real, top objections, one action.
   No markup before every field has evidence.
2. **Concept.** One thesis with its sketches at 1440 and 390; three only for variants. Two sketches with the same composition count as one. The skeleton
   "text left, small picture right, three equal cards" is refused.
3. **Copy.** Written and cut before layout. Headline at most 7 words, subhead at most 15, headings name the thing in at most 6 words, a page at most 450
   words with 80 per window as the target; shown, not stated.
4. **Data and build.** From the shipped parts, with the real product as the picture. Seeded, varied data and a live picture of the product. One bold element
   per page; the rest stays plain.
5. **Judge.** Shots at 1440 and 390 with the film; the measured gates; a fresh reviewer scores by `rubric.md` as a floor of 70; the owner's verdict passes the
   page; at most four rounds.

## Choosing between variants without traffic

Agents' taste is a sieve, not a verdict: in a published blind test agent judges and the human author disagreed on most pairs. So:

1. **Five-second test.** Five fresh agents each see only the first screen (1440 and 390) and answer: what is it, for whom, what is different, what do I click. A
   variant needs four of five right against the brief.
2. **Blind pairwise.** Each pair goes to five fresh agents as pictures only, in both orders, one-sentence reason. A win needs four of five in both orders.
3. **Human bench.** The owner's galleries of benchmark first screens and our variants, with the numbers from `make bench`.
4. **Hard gates.** A variant must clear the word and motion gates, and the two negative fixtures stay under 65 (the `fixtures` folder of `docs/landing/`).
5. **The owner decides.** His verdict passes a page. The jury's result is shown first and never ships a page alone.

Competitor screenshots are unlicensed pictures: they stay in the gitignored shot folder, never in a commit, a pull request or an artifact.

## Proof, when there are no customers

Never invented: no logo wall, testimonial, rating or download figure that our own machines produced. Usable: a live part on the page, a captured transcript, a
reproducible measurement with its command, a dated comparison with sources that includes where we lose, the licence, the source, the release history, apps the
maintainer really runs. Every number on a page is generated at build time from the package, the repository or a committed snapshot; typed counts rot.

## Motion

Motion shows the product working: a reveal, a vote, a lint error that turns green. CSS first, one delegated listener second, an island with a still poster last.
Scroll-driven animation, `sibling-index()`, anchor positioning and cross-document view transitions are Baseline newly available since late 2026, so they are
enhancements: inside `@supports` and `prefers-reduced-motion: no-preference`, and the fallback is the finished content, never a hidden start state. 100 to 600 ms;
nothing delays the action. ClientRouter and Astro's JavaScript prefetch stay off; cross-document transitions and speculation rules replace them at no script.

## Craft ranges

Measured by computed style at 1440x900 on 12 product pages (Linear, Vercel, Resend, Raycast, Clerk, Supabase, PostHog, Attio, Railway, Stripe, Cal.com, Framer).
They are ranges to check a page against, not a template.

|                                 | Range                                                                                                                                                                          | basalt-ui.com today                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| h1                              | 44 to 96 px, most 54 to 64; weight 400 to 600; line height 0.95 to 1.15; tracking -0.01 to -0.06 em; at most two lines                                                         | 52 px, weight 600, no tracking, three lines |
| h1 at 390 px                    | 0.53 to 0.77 of the desktop size                                                                                                                                               | 40 px                                       |
| subline                         | 16 to 20 px, 420 to 790 px wide                                                                                                                                                | fits                                        |
| h2                              | 0.55 to 0.8 of the h1                                                                                                                                                          | 30 px                                       |
| distinct text sizes             | 8 to 13 on the plainest pages, 17 to 29 on the busiest; at most 12 here                                                                                                        | 8                                           |
| section padding                 | 96 to 128 px top and bottom                                                                                                                                                    | 48 to 80 px                                 |
| text container, product picture | 1080 to 1232 px, 1184 to 1392 px                                                                                                                                               | 1232 px, about 580 px                       |
| product frame                   | frontal and flat, radius 12 to 20 px, one 1 px border at 6 to 10 % contrast, no drop shadow, cropped by the fold with about half visible, 120 to 330 px under the h1           | none                                        |
| bento                           | two to four columns, gap 1 px (joined by hairlines) or 8 to 16 px, tiles 260 to 440 px tall, the picture first, then a 15 px title and one muted line                          | text first, picture in a well               |
| navigation                      | 52 to 76 px, five to seven items, one filled action; menus in three to five columns of title and one-line description; a full-screen sheet on the phone with the action pinned | no action                                   |
| page length                     | 5,900 to 18,200 px                                                                                                                                                             | 3,000 px                                    |
| ink contrast                    | 16:1 or more for headings                                                                                                                                                      | fits                                        |
| motion                          | hover 100 to 200 ms, entrances 300 to 600 ms, always a reduced-motion branch                                                                                                   | none                                        |

None of the pages tilts its product picture and none draws a glow in CSS: real product UI is the decoration.

## Search and AI answers

- Google's own guide says llms.txt, chunking and rewriting for AI do nothing for Search; FAQ rich results ended on 2026-05-07. We keep llms.txt and Markdown
  twins as a convenience for coding agents, never as a ranking bet.
- What the studies support: the page answers the question asked, in server HTML, with a date and real figures. Most AI crawlers run no JavaScript, so a
  chart or table in an island has its headline number, caption and data summary in the HTML.
- Both sites allow every crawler (the owner, 2026-12-11: crawlers and AI bots may access everything).
- Every page: unique title and description, canonical, share image 1200x630, icons, `theme-color` pair, and for articles author URL and modified date.

## Reference sources

Terms, licences and robots rules as read on 2026-12-11; read them again before relying on one.

| Use                                            | Source                                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Agent-readable without an account              | Landing Gallery and DesignTaste (both MCP), Land-book section pages, Navbar Gallery, CTA Gallery, Bento Grids            |
| Read the structure only, copy no code          | Tailwind Plus, Aceternity UI, React Bits (Commons Clause), Once UI (non-commercial)                                      |
| MIT, may inform a part rewritten on our tokens | shadcn/ui blocks, Magic UI, Motion Primitives, Launch UI, HyperUI, Cult UI                                               |
| Do not automate                                | Mobbin and Refero without a paid plan (terms), 21st.dev (terms), Godly and SaaS Landing Page (robots.txt refuses agents) |

## The loop

Foundations in the package, then three variants for basalt-ui and two challengers for Free Planning Poker, a jury, the gaps back into the package, a release,
a second round on both pages, then the retrospective with the owner on Sunday 2026-12-13. A gap found while building a page is filed on the package with a
repro, never worked around in the page.
