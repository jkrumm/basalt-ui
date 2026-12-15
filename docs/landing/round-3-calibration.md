# Landing rubric, round-3 calibration (rock-lay-rules)

The rubric of plan row rock-lay-rules (`packages/basalt-ui/agent/reviewer/rubric-landing.md`): Message 20, Proof 10, Visual 20,
Craft 10, Motion 15, Mobile 10, Action 15, and the cap-60 gates for prose words (80 a window, 450 a page), no motion, a row of
numeric figures and the human bench median. Bar: both rejected pages under a median of 65, Linear and shadcn/ui at 78 or more.

## Method

Three fresh `basalt-site-reviewer` agents per shot folder (the Agent tool, no brief; the agents ran on Opus 5.5), each on its own
copy of the folder under `.basalt/calib-<round>-<n>-<name>`, the rubrics named by path. Folders: the two negative fixtures in
`docs/landing/fixtures/`, and linear.app and ui.shadcn.com shot on 2026-12-15 into `.design-parity/bench/2026-12-15/` with the
bench's own command (`shot / --base <url> --landing / --film --states rest`): the bench's 2026-12-14 shots were gone with its
worktree, and ui.shadcn.com is not among the ten pages of `bench.json`.

Measured on the shots, desktop: linear.app `maxWindow.words` 119 (109 at 390), `words.page` 321, `timeFramesDistinct` 5;
ui.shadcn.com 219 (all of it text inside its component demo, counted out by the rubric's rule for a page that tags no picture),
326, 2; basalt-ui.com 3.29.0 233, 581, 4; FPP beta 216, 503, 1.

## Round 1 (2026-12-15)

| Folder                          | Scores     | Before the caps | Median | Gates hit (every scorer)                                                                            |
| ------------------------------- | ---------- | --------------- | ------ | --------------------------------------------------------------------------------------------------- |
| basalt-ui-com-3.29.0 (negative) | 60, 60, 60 | 76, 75, 79      | 60     | words, numeric figures, bench median (233 above 210, 4 frames below 6); Message capped by headings  |
| fpp-beta-2026-12-14 (negative)  | 60, 60, 60 | 72, 73, 72      | 60     | words, nothing moves, numeric figures, bench median; Message capped by headings                     |
| linear-app (positive)           | 60, 60, 60 | 73, 75, 75      | 60     | words (119 in one window: three feature blurbs and two customer quotes); Message capped by headings |
| ui-shadcn-com (positive)        | 76, 75, 77 | 76, 75, 77      | 76     | none                                                                                                |

Both negatives pass their bound; both positives miss theirs. The row fails.

## Why no further round

The rubric edits a round may make cannot reach the positives:

- **Linear** is capped by the 80-word window gate, the owner's limit of decision 4. Without it Linear scores 73 to 75: Message
  12 (four section headings are claim sentences, so the heading gate caps it), Motion 11 (its entrances run 1000 to 1600 ms and
  hold the action back, 0 of 4), Action 11 to 12 (nothing beside "Get started" says what it costs), Proof 8 (no limit or
  comparison). Each of those is an item or gate the row decided.
- **shadcn/ui** hits no gate and scores 75 to 77 on the decided items: Motion 7 to 10 (one place barely moves), Mobile 6 to 7 (the
  desktop grid shrunk whole at 390), Proof 8, Action 11 to 12.
- **The items do not separate the pages; only the gates do.** Before the caps the rejected basalt-ui.com page scores 75 to 79, as
  high as Linear and shadcn/ui; the rejected FPP page 72 to 73.

Lifting a positive to 78 means changing a weight, an item or the 80-word limit that the row and the owner's decision 4 settled, so
the row ends blocked with these numbers instead of a rubric edit or a rerun.
