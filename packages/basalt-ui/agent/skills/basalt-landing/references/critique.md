Critique judges the rendered page, never the source. A builder's eye is not a test: you never score your own page, and every verdict below comes from an agent that did not build it. The loop is commands you run, the same in Claude Code and OpenCode.

## One round

Shoot every page that sells into a fresh folder per round, after `bun run build`:

```sh
./node_modules/.bin/basalt-ui shot / --dist dist --out .basalt/shots-1 --landing / --film
```

Each route named by `--landing` gets `_fold` crops (1440x900 and 390x844, light and dark) and `_page` full-page shots. `--film` records the hero's motion in `metrics.json` `film`. The next round is `shots-2`; `--out` must not exist yet. Then:

0. **Measured gates.** Before any agent is called, read `metrics.json`: in `pages[].words`, `maxWindow.words` is at most 150 (aim at 80) and `page` at most 450; in `film`, `timeFramesDistinct` is above 1 (the hero moves) and two more places move, seen in the time frames, in a scroll pair (`scrollFramesMoved`) or in `scrollLinkedMoved`, as the rubric counts them. Fix a miss first.

1. **Five-second test.** Start five fresh agents (Claude Code: the Agent tool; OpenCode: a `general` subagent through the task tool). Give each only the four `_fold` crops of one route, no brief and no source, and ask: what is it, for whom, what is different, what do I click. Compare each answer with the brief. The page passes at four of five right on all four questions. Also give each agent the first screens of two benchmark pages (the `_fold` crops from `make bench` in the basalt-ui repository; without them, rank nothing and use the rubric's bench medians), unlabelled, to rank with the page: a page ranked last by three of five fails the round.
2. **Review.** Hand the round to the `basalt-site-reviewer` subagent with the path of the page's record (`docs/design/landing.md` for the home page) as the brief, and the previous round's `last.json` from round two on. It scores each landing route out of 100 by the landing rubric and names every gate hit.
3. **Fix** the gates first, then the lowest axis; a five-second miss is a Message fix (headline, subline, first-screen picture). Change what the reviewer cited, nothing beside it.

Where the harness has no subagents, say "reviewer not run" in the report and stop at the build; an inline score of your own counts as 0.

## Bars and rounds

A page clears the floor at 70 or more with no gate hit and the five-second test passed. The floor blocks a page and never ships one: the owner's verdict is the pass. Report the score, the gates and the `_fold` crops to him and stop; never put a page live on its score. Four rounds at most; after the fourth, report the score per axis, the lowest one and what the product lacks to lift it.

## Choosing between variants

Only when two or more variants are built:

1. Each must pass the five-second test.
2. **Blind pairwise.** Each pair of first screens goes to five fresh agents as pictures only, labelled A and B, in both orders, with the question: which page would make you try the product, and why in one sentence. A win needs four of five in both orders.
3. The owner sees each variant that clears the floor side by side (first screens at 1440 and 390, score, words per window, motion count); the one he picks goes live in one commit and the others stay reachable at their routes. The blind pairwise result is shown to him; it never decides.

## Record

Under `## Critique` in the page's record, one line per round: the shot folder, the score per axis, gates hit, the five-second result (for example 4/5), and what changed for the next round.
