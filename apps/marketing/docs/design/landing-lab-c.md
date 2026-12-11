# Landing variant C: /lab/c

The record of the basalt-landing phases for `/lab/c` (plan row `land-site-c`). Thesis fixed by the plan: one system in your color.
The words live in `src/components/landing-c/words.ts`; gaps met while building are in `docs/landing/friction/land-site-c.md` at the repo root.

## Brief

| Field                 | Content                                                                                                                                                                                                                                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Audience**          | a developer or small team building internal tools, consoles and dashboards in React with a coding agent (Claude Code, OpenCode, Codex)                                                                                                                                                                                                  |
| **Job**               | get a data-heavy app that looks professional in their own brand color on every page, in light and dark, without designing a palette                                                                                                                                                                                                     |
| **Alternative today** | shadcn/ui with a hand-tuned theme (a CSS variable per role, per scheme), a chart library with its own palette, and an agent that drifts to raw hex and `dark:` forks                                                                                                                                                                    |
| **Promise**           | one accent seed derives the brand, chart and sequence colors for both schemes with contrast gated, every shipped part reads them, and the lint keeps an agent's edits on them                                                                                                                                                           |
| **Proof objects**     | the demo's start page captured in three seeds on a phone (`overview`, `overview-violet`, `overview-orange` in `src/data/proof.json`); a live seed switch that sets `data-accent` through `setAppearance` so this page follows; a live chart island on `chart-1`; the real `basalt-ui lint` transcript refusing a hex and a `dark:` fork |
| **Objections**        | "can I use my exact brand hex", "what does the seed leave alone", "3.0 is new", "I need to own a component", "why not shadcn/ui", "will tables scale"                                                                                                                                                                                   |
| **One action**        | copy the agent prompt (`#start`); beside it `bun add basalt-ui`; second link: `/demo/`                                                                                                                                                                                                                                                  |
| **Not for**           | free-form marketing design, million-row grids, teams that want to own every component's source from day one                                                                                                                                                                                                                             |
| **Must not claim**    | download counts, stars, "MIT", "cannot look unprofessional", a contrast ratio the build does not print                                                                                                                                                                                                                                  |

## Concept

Three theses for this page's own claim (one system in your color); C1 is built, C2 and C3 are the next round's variants.

**C1, three seeds side by side (built).** Claim: one seed and the whole product follows. Headline: "One accent color. The whole product follows."
First screen: centered promise, actions, the seed switch, then the same phone screen in three seeds side by side, cut at the chart where the
seed shows; color is the bold element. Pattern: product in frame, with the product itself as the action (the switch re-colors the page).

```text
1440
+----------------------------------------------------------------------+
| Basalt UI  Components Docs Guides Demo Changelog      GitHub [Start] |
|              One accent color. The whole product follows.            |
|     Pick a seed. basalt-ui derives the brand and chart colors ...    |
|            [Get the agent prompt]   [Open the live demo]             |
|              Pick a seed: this page follows  (o)(o)(o)               |
|  +----------------+   +----------------+   +----------------+        |
|  | phone, blue:   |   | phone, violet: |   | phone, orange: |        |
|  | order tiles,   |   | the same tiles |   | the same tiles |        |
|  | bars in blue   |   | bars in violet |   | bars in orange |        |
```

```text
390
+----------------------------+
| Basalt UI   [Start] [Menu] |
| One accent color. The      |
| whole product follows.     |
| Pick a seed. basalt-ui ... |
| [Get the agent prompt]     |
| [Open the live demo]       |
| Pick a seed (o)(o)(o)      |
| +------++------++------+   |
| |blue  ||violet||orange|   |
```

**C2, the page wears your seed.** Claim: what you see is the product, already in your color. First screen: one full-width desktop window of the
demo with a seed field in its toolbar; the page around it is drawn in the seed too. Bold element: the brand band behind the window.

**C3, the derive table.** Claim: one hex in, a contrast-checked palette out. First screen: split, a seed input left and the derived ramp for
light and dark as a live table right, with each gate's measured ratio. Bold element: the ramp. Needs the build to print the ratios first.

Choice: C1, because the three real captures are the strongest proof object this thesis has today, and a still of it carries the claim without
interaction.

## Copy

- hero title: "One accent color. The whole product follows." (7 words)
- hero subline: "Pick a seed. basalt-ui derives the brand and chart colors for light and dark, contrast checked, and the shell, tables, charts and chat follow." (24 words); evidence: the three phones
- hero actions: "Get the agent prompt" (to `#start`), "Open the live demo"
- facts: release and date, licence, chart kinds, lint rules; all from `proof.json`
- section 2: "Light and dark come from the same seed"; evidence: the two windows of the picked seed and the live token swatches
- section 3: "Charts take the seed as their first series"; evidence: the live LinkedData island
- section 4: "Change the rest at the depth you need"; evidence: five true snippets (seed, props, slots, hooks, eject)
- section 5: "Your agent cannot paint outside the seed"; evidence: the lint transcript from `proof.json`
- section 6: "Start with one paste"; evidence: the prompt, the install command, doctor's checks
- questions: "What people ask before they pick a seed", six objections from the brief
- close: "Your seed, on every page your agent writes", the hero's actions in the same words

## Critique

- Round 1 (`.basalt/shots-1`): 75/100, no gate. Message 19/25, Proof 11/15, Visual 15/20, Craft 7/10, Motion 3/5, Mobile 7/10, Action
  13/15. Five-second test: 5/5 on what, different and click; for whom stayed generic ("developers building apps"), none named React or
  dashboards. Next: the subline names React dashboards and internal tools, `bun add basalt-ui` beside the actions, one readable phone at 390
  that follows the seed, a fifth fact (parts), the limits visible in the start section, which loses its empty column.
- Round 2 (`.basalt/shots-2`): 82/100, no gate. Message 22, Proof 12, Visual 15, Craft 8, Motion 3, Mobile 9, Action 13. Five-second test
  5/5 on all four questions (React dashboards and internal tools named by all five). Next: the ladder's step headings become claims, the
  light and dark windows show a square detail, not the whole start page the hero already shows.
- Round 3 (`.basalt/shots-3`): 84/100, no gate. Message 23, Proof 12, Visual 16, Craft 8, Motion 3, Mobile 9, Action 13. Fold unchanged
  since round 2, so its five-second result (5/5) stands. Stopped here: the lowest axis left is Proof (3/6 on use), and what lifts it is a
  named app running basalt-ui on a public host, which this page cannot invent; the seed dots at 390 are the swatch picker's own size.
- Round 4 (`.basalt/shots-4`, after the review's step back): 84/100, no gate, every axis as in round 3. Five-second test 5/5 on all
  four questions. Changed: the seed switch draws Segmented with the seed names (SwatchPicker is no site part, friction 12), the hero and
  window shots follow the site's scheme switch (SitePicture), the stored seed is cleared when the page is left. Left as the product's
  limits: Proof (a named app on a public host), the 26 px swatch size the reviewer still reads into the named switch, the shared nav action.
