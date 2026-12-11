# Brief: basalt-ui.com

Read `CONCEPT.md` first. Figures were verified in the tree on 2026-12-11; the page generates them, it never types them.

| Field                 | Content                                                                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Audience**          | a developer or small team building internal tools, consoles and dashboards in React with a coding agent (Claude Code, OpenCode, Codex) |
| **Second audience**   | the same developer's docs or marketing site on Astro; it gets one section, not the hero                                                |
| **Job**               | get a data-heavy app that looks and behaves professionally on every page, on the phone too, without designing it                       |
| **Alternative today** | shadcn/ui plus a table recipe, a chart library, a hand-built shell, a chat kit, and an agent that styles each page differently         |
| **Promise**           | everything around your data is already built, and the guards keep it that way when an agent writes the next page                       |
| **One action**        | copy the prompt for your agent; beside it the install command; second link: open the live demo                                         |
| **Not for**           | free-form marketing design, million-row grids, teams that want to own every component's source                                         |

## Message order

1. **Already there.** App shell, tables with four layouts and a phone mode, nine chart kinds, cards, forms, AI chat parts, TanStack Router, Query, Table, Form and
   Virtual bound.
2. **Stays consistent.** A lint plugin fails the agent's edit and names the fix, types refuse a wrong composition, a shipped reviewer scores the rendered page.
   No competitor homepage read on 2026-12-11 claims this. Agent skills alone are not a difference: shadcn, HeroUI, ReUI and the other big libraries have them.
3. **Flexible.** One accent seed derives both schemes with contrast held; props, slots, headless hooks, then eject.
4. **Same look on the docs site.** Static Astro parts, no module JavaScript.

## Proof objects (real output, never a drawing)

| Claim         | Object                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------- |
| Already there | the playground's Dashboard page as a framed picture in both schemes, linking to the live demo |
| Tables        | a live `DataTable` island, wide and as phone cards                                            |
| Linked data   | a chart and a table where hovering one lights the other                                       |
| Guards        | the transcript of a real `basalt-ui lint` run on a bad snippet, then the fixed page           |
| Flexible      | the same dashboard under three accent seeds                                                   |
| Agent kit     | `init` and `doctor` output, the list of placed skills and rules                               |

## Objections the page answers

Young project (3.0 is from 2 December 2026): say so, show the changelog and the migration rows. One maintainer: Apache-2.0, `src/` in the package, eject per part.
Opinionated: show the ladder from prop to eject. "Why not shadcn": an honest, dated table with rows we lose (community size, number of components, grid scale).

## Three variants (one row each, all under /lab/)

|       | Thesis                      | Headline to start from                                    | First screen                                                                                                                           |
| ----- | --------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **A** | everything is already there | Everything around your data is already built.             | centered promise, then a full-width framed dashboard bleeding off the fold; the page is a tour of real surfaces                        |
| **B** | the guards                  | Your agent writes the page. Basalt keeps it professional. | the agent loop as the hero: prompt, failed lint with the named fix, the finished page; dark-first, transcript type as the bold element |
| **C** | one system, your color      | One accent color. The whole product follows.              | one dashboard split or cycled through three seeds, color as the bold element; the visitor switches the seed                            |

A variant may improve its headline inside its thesis; it may not change the thesis, or the jury compares the same page three times.

## Claims the page must not make

Download counts (mostly our own CI and agents), stars, "cannot look unprofessional", "MIT" (the licence is Apache-2.0), "about 2 kB" of inline script unless the
build measures it.

## Events (Umami, already on the site)

`copy_agent_prompt`, `copy_install`, `open_demo`, `docs_open`, `github_click`. Main rate: `copy_agent_prompt` per visit.
