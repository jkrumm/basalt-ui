# Landing record: `/lab/r2` (variant B, the guards)

Variant B was built at `/lab/b`. The jury of 2026-12-11 (`docs/landing/round-1.md`) picked it and it was the home page until 2026-12-16, when the design session's page became `/`; it now lives at `/lab/r2`.

The page's record by the `basalt-landing` skill. The brief and the thesis come from `docs/landing/brief-basalt-ui.md` (variant B);
the plan row is `land-site-b`. Words live in `src/components/landing-b/words.ts`, figures and transcripts in
`src/components/landing-b/data.ts` (read from `src/data/proof.json` and the package at build time).

## Brief

| Field                 | Content                                                                                                                                                                                                                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Audience**          | a developer or small team building internal tools, consoles and dashboards in React with a coding agent (Claude Code, OpenCode, Codex)                                                                                                                                                         |
| **Job**               | get a data-heavy app that looks and behaves professionally on every page, phone included, without designing it                                                                                                                                                                                 |
| **Alternative today** | shadcn/ui plus a table recipe, a chart library, a hand-built shell and an agent that styles each page differently                                                                                                                                                                              |
| **Promise**           | your agent writes the page and the guards keep it professional: a lint error that names the fix, types that refuse a wrong layout, a reviewer that scores the render                                                                                                                           |
| **Proof objects**     | the real `basalt-ui lint` run on a bad page and on its fix (`proof.json` `lint`); the shipped rule files with the guard each rule names (`agent/rules/*.md`); the landing rubric the reviewer scores by (`agent/reviewer/rubric-landing.md`); `init` and `doctor` output; captures of the demo |
| **Objections**        | which agents it works with; too young (3.0 from 2 December 2026); one maintainer; why not shadcn/ui with a skill; every app looks the same                                                                                                                                                     |
| **One action**        | copy the prompt for your agent; beside it the install command; then the live demo                                                                                                                                                                                                              |
| **Not for**           | free-form marketing design, million-row grids, teams that want to own every component's source                                                                                                                                                                                                 |
| **Must not claim**    | download counts, stars, "cannot look unprofessional", MIT, any typed count or transcript                                                                                                                                                                                                       |

## Concept

The thesis is fixed by the plan (the guards); the three concepts below differ in how the first screen is composed.

1. **The loop in one window (chosen).** Headline, subline, then one framed window across the content width with three panes:
   the prompt with its copy action, the agent's first edit failing lint with the named fixes, the run after the fixes passing
   beside a page the parts render. The bold element is the transcript type. It shows the whole claim before a scroll.
2. **Prompt bar.** Centered headline, the prompt as a wide bar under it, the lint transcript below as a full-width terminal.
   Refused: the product (the rendered page) falls under the fold.
3. **Split before and after.** Text left, a before/after source diff right. Refused: it is the "text left, small picture
   right" skeleton and shows code, not the product.

```text
1440: concept 1
+----------------------------------------------------------------------+
| Basalt UI  Components Docs Guides Demo Changelog   GitHub [Get the prompt]
|                                                                      |
| Your agent writes the page.                                          |
| Basalt keeps it professional.                                        |
| React parts for dashboards ... lint that ... names the fix.          |
| +------------------------------------------------------------------+ |
| | The loop: prompt, lint, page                                     | |
| | You paste          | Your agent's first edit | After the fixes   | |
| | [prompt text]      | $ basalt-ui lint ...    | $ basalt-ui lint  | |
| | [Copy the prompt]  | :7 page-root <div> fix  | exit 0            | |
| | bun add basalt-ui  | :7 color-literal ...    | [overview capture]| |
| | Open the live demo | ... exit 1              |                   | |
```

```text
390: concept 1
+----------------------------+
| Basalt UI [Get the prompt] |
| Your agent writes the      |
| page. Basalt keeps it      |
| professional.              |
| React parts ... the fix.   |
| +------------------------+ |
| | You paste              | |
| | [prompt text]          | |
| | [Copy the prompt]      | |
| | bun add basalt-ui      | |
```

## Copy

| Where                   | Words                                                                                                            | Evidence beside it                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| hero title (9 words)    | Your agent writes the page. Basalt keeps it professional.                                                        | the loop window                                                                  |
| hero subline (19 words) | React parts for dashboards and internal tools, with a lint that fails your agent's wrong edit and names the fix. | the lint pane                                                                    |
| hero action             | Copy the prompt                                                                                                  | the prompt, generated from the commands of `proof.json` `setup`                  |
| facts                   | lint rules, parts, release, licence                                                                              | `proof.json`, each with its source link                                          |
| section 1               | The lint error is your agent's next instruction                                                                  | the bad and fixed source with their exit codes                                   |
| section 2               | A wrong layout does not compile                                                                                  | four rules of `basalt-page.md` with their guards, counts from the six rule files |
| section 3               | A reviewer scores the page it sees, not the code                                                                 | the `shot` command and the rubric's axes                                         |
| section 4               | One command puts the rules in your repository                                                                    | `init` and `doctor` output                                                       |
| section 5               | The parts are built; your agent only arranges them                                                               | four captures of the demo                                                        |
| questions               | What a team asks before it lets an agent use basalt                                                              | six objections from the brief                                                    |
| close                   | Paste one prompt. The guards hold every page after it.                                                           | the same prompt and action                                                       |

The prompt starts from a React app: `proof.json` `setup` ran it after `bun create vite . --template react-ts`; an agent run of the
prompt itself on an empty repository was not recorded.

## Critique

One line per round: shot folder, score per axis, gates, five-second result, what changed. Reviewer: a fresh
`basalt-site-reviewer` (Sonnet) per round; five-second test: five fresh agents on the four `_fold` crops.

| Round | Shots             | Score | Message, Proof, Visual, Craft, Motion, Mobile, Action | Gates | Five-second            | Changed for the next round                                                                                                                                                            |
| ----- | ----------------- | ----- | ----------------------------------------------------- | ----- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `.basalt/shots-1` | 73    | 23, 12, 12, 8, 2, 5, 11                               | none  | 5/5                    | demo capture to most of the window width, prompt beside the headline, header action dropped on this page, cost beside the action, limits named in the close, demo link a 40 px button |
| 2     | `.basalt/shots-2` | 87    | 24, 13, 16, 9, 2, 8, 15                               | none  | 5/5                    | the demo capture before the lint pane under 800 px                                                                                                                                    |
| 3     | `.basalt/shots-3` | 89    | 24, 13, 16, 9, 2, 10, 15                              | none  | 5/5                    | two literal backticks out of section prose (P3), `SiteSplit` through an adapter for `astro check`                                                                                     |
| 4     | `.basalt/shots-4` | 89    | 24, 13, 16, 9, 2, 10, 15                              | none  | first screen unchanged | stop: what is left needs a checkable user of basalt (Proof), a smaller prompt box (Visual) and recorded motion (Motion caps stills at 3)                                              |
