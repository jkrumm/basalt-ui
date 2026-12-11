# Landing variant A: /lab/a

Plan row `land-site-a`. The page record the `basalt-landing` skill asks for: brief, concept, copy, one line per critique round.

## Brief

The brief is `docs/landing/brief-basalt-ui.md` (repository root), variant A. In short:

| Field             | Content                                                                                                                                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Audience          | a developer or small team building internal tools, consoles and dashboards in React with a coding agent                                                                           |
| Job               | a data-heavy app that looks and behaves professionally on every page, on the phone too, without designing it                                                                      |
| Alternative today | shadcn/ui plus a table recipe, a chart library, a hand-built shell, a chat kit, and an agent that styles each page differently                                                    |
| Promise           | everything around your data is already built, and the guards keep it that way when an agent writes the next page                                                                  |
| Proof             | the demo company's pages captured in both schemes (`src/data/proof.json`), a live DataTable, a chart and list on one focus, a real `basalt-ui lint` run, the real `doctor` output |
| Objections        | young project, one maintainer, opinionated, why not shadcn, scale, docs site                                                                                                      |
| One action        | copy the prompt for your agent; then the install command; then the live demo                                                                                                      |

## Concept

Thesis A is fixed by the plan: everything is already there. First screen: a centered promise and a full-width framed
dashboard that runs off the fold; below it a tour of real surfaces.

```
1440                                                    390
+------------------------------------------------+     +----------------+
| header                                [Get st] |     | header  [Get]  |
|      Everything around your data               |     | Everything     |
|          is already built.                     |     | around your    |
|   shell, tables, charts, AI chat ... lint      |     | data is ...    |
|  [ > Set up basalt-ui ...  |Copy the prompt| ] |     | [> Set up ..]  |
|   paste into ... / bun add / live demo         |     | [Copy prompt]  |
| +----------------------------------------------|     | +------------+ |
| | basalt-ui.com/demo                           |     | | demo (phone| |
| | rail | KPI strip | bars | ranked list  ...   |     | | capture)   | |
```

Then: checkable facts, tabs over one stage (five whole pages), the live table full width, chart and list on one focus,
two phone captures, the lint transcript, the agent setup with the real doctor output, objections, the close with the
same prompt bar.

## Copy

Words live in `src/components/landing-a/words.ts`; every count there is read from `proof.json`, the changelog or the
Agents docs page at build time.

| Where                   | Words                                                                                                           | Evidence beside it                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Hero title (7 words)    | Everything around your data is already built.                                                                   | the framed demo dashboard                  |
| Hero subline (20 words) | Shell, tables, charts and AI chat for React, bound to TanStack, with lint that keeps your coding agent on them. | the same capture; the lint section         |
| Hero action             | Copy the agent prompt                                                                                           | the prompt of `/docs/agents`, copied whole |
| Tour heading            | Open the page you were about to build                                                                           | five captured pages                        |
| Table heading           | Your rows become a table, a board or a gallery                                                                  | the live DataTable                         |
| Linked heading          | Point at a bar and its row lights up                                                                            | the live chart and list                    |
| Phone heading           | On a phone the same pages become lists                                                                          | two phone captures                         |
| Guards heading          | The next page your agent writes stays on the system                                                             | the real lint run                          |
| Start heading           | One paste sets up the app and its agent                                                                         | the prompt and the real doctor output      |
| Questions heading       | What you will ask before you adopt it                                                                           | six objections from the brief              |
| Close                   | Start with one paste; Copy the agent prompt                                                                     | the same prompt bar                        |

## Critique

One line per round: shot folder, score per axis, gates, five-second result, what changed next.

- Round 1, `shots-a1`: 78. Message 20, Proof 10, Visual 15, Craft 7, Motion 3, Mobile 10, Action 13; gates none; five-second 4/5 (one tester hedged on what is different). Next: a named public app on the release facts, the wrong-pick line visible over the questions, no header button beside the page's action, transcripts wrapped instead of cut, the hero note on one line.
- Round 2, `shots-a2`: 86. Message 20, Proof 13, Visual 17, Craft 8, Motion 3, Mobile 10, Action 15; gates none; five-second 5/5. Left: wide-screen section rhythm and the live table's two-line Service rows (the shared `LiveTable` island of the live page, out of this row's scope); lint in the first screen is variant B's thesis.
